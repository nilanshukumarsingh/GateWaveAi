import type { McpToolExecutionResult } from "@gateweave/shared";
import { ActionStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { AppError } from "../middleware/errorHandler.js";
import { recordAuditLog } from "../modules/audit/audit.service.js";
import type { AuthContext } from "../types/express.js";
import { assertActionApproved } from "./approval-guard.js";
import { mcpClient } from "./client.js";
import { getToolDefinition } from "./registry.service.js";
import type { ExecuteApprovedActionResult } from "./types.js";
import { verifyToolExecution } from "./verification.service.js";

export async function invokeReadOnlyTool(
  auth: AuthContext,
  toolName: string,
  rawArgs: Record<string, unknown>
): Promise<McpToolExecutionResult> {
  const toolDef = getToolDefinition(toolName);
  if (!toolDef) {
    throw new AppError(404, "TOOL_NOT_FOUND", `MCP tool '${toolName}' is not registered`);
  }
  if (toolDef.classification !== "READ") {
    throw new AppError(
      403,
      "APPROVAL_REQUIRED",
      `Write tool '${toolName}' cannot be invoked without an approved WorkflowAction`
    );
  }

  const parsedArgs = z.object(toolDef.inputShape).parse(rawArgs);
  const result = await mcpClient.callTool(toolName, parsedArgs as Record<string, unknown>);

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "MCP_READ_TOOL_EXECUTED",
    entityType: "McpTool",
    entityId: toolName,
    executionMode: result.executionMode,
    metadata: {
      provider: result.provider,
      status: result.status,
      success: result.success,
    },
  });

  return result;
}

export async function executeApprovedWorkflowAction(
  auth: AuthContext,
  workflowActionId: string
): Promise<ExecuteApprovedActionResult> {
  const action = await prisma.workflowAction.findFirst({
    where: {
      id: workflowActionId,
      workflow: { organizationId: auth.organizationId },
    },
    include: {
      workflow: { select: { id: true, organizationId: true } },
    },
  });

  if (!action) {
    throw new AppError(404, "ACTION_NOT_FOUND", "Workflow action not found");
  }

  if (!action.toolName) {
    throw new AppError(400, "MISSING_TOOL", "Workflow action has no assigned MCP tool");
  }

  const toolDef = getToolDefinition(action.toolName);
  if (!toolDef) {
    throw new AppError(404, "TOOL_NOT_FOUND", `MCP tool '${action.toolName}' is not registered`);
  }

  const rawArgs = (action.inputPayload as Record<string, unknown> | null) ?? {};
  const parsedArgs = z.object(toolDef.inputShape).parse(rawArgs);

  // Enforce approval for consequential write operations
  if (toolDef.classification === "WRITE" || toolDef.requiresApproval) {
    await assertActionApproved({
      workflowId: action.workflowId,
      workflowActionId: action.id,
      toolName: action.toolName,
      inputPayload: action.inputPayload,
    });
  }

  // Prevent duplicate execution using idempotency & atomic state transition
  if (action.status === ActionStatus.SUCCESSFUL || action.status === ActionStatus.VERIFIED) {
    throw new AppError(
      409,
      "DUPLICATE_EXECUTION",
      `Action '${action.idempotencyKey}' has already been executed (${action.status})`
    );
  }

  const claimed = await prisma.workflowAction.updateMany({
    where: {
      id: action.id,
      status: { in: [ActionStatus.APPROVED, ActionStatus.FAILED] },
    },
    data: {
      status: ActionStatus.EXECUTING,
      errorMessage: null,
    },
  });

  if (claimed.count === 0) {
    throw new AppError(
      409,
      "ACTION_NOT_EXECUTABLE",
      `Action cannot execute from current status '${action.status}'`
    );
  }

  const execution = await mcpClient.callTool(action.toolName, parsedArgs as Record<string, unknown>);

  if (!execution.success || execution.status === "FAILED" || execution.status === "NOT_CONFIGURED") {
    await prisma.workflowAction.update({
      where: { id: action.id },
      data: {
        status: ActionStatus.FAILED,
        executionResult: execution as unknown as Prisma.InputJsonValue,
        errorMessage: execution.message,
        executedAt: new Date(execution.executedAt),
      },
    });

    await recordAuditLog({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorType: "USER",
      action: "MCP_ACTION_FAILED",
      entityType: "WorkflowAction",
      entityId: action.id,
      executionMode: execution.executionMode,
      metadata: {
        toolName: action.toolName,
        idempotencyKey: action.idempotencyKey,
        errorCode: execution.errorCode,
      },
    });

    return {
      actionId: action.id,
      finalStatus: "FAILED",
      execution,
      verification: null,
    };
  }

  // Store successful execution first (separate from verification!)
  await prisma.workflowAction.update({
    where: { id: action.id },
    data: {
      status: execution.status === "MANUAL_REVIEW" ? ActionStatus.MANUAL_REVIEW : ActionStatus.SUCCESSFUL,
      executionResult: execution as unknown as Prisma.InputJsonValue,
      executedAt: new Date(execution.executedAt),
    },
  });

  if (execution.status === "MANUAL_REVIEW") {
    await recordAuditLog({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorType: "USER",
      action: "MCP_ACTION_MANUAL_REVIEW",
      entityType: "WorkflowAction",
      entityId: action.id,
      executionMode: execution.executionMode,
      metadata: { toolName: action.toolName, idempotencyKey: action.idempotencyKey },
    });

    return {
      actionId: action.id,
      finalStatus: "MANUAL_REVIEW",
      execution,
      verification: null,
    };
  }

  // Independent verification step
  const verification = await verifyToolExecution({
    toolName: action.toolName,
    args: parsedArgs as Record<string, unknown>,
    executionResult: execution,
  });

  const finalStatus: ExecuteApprovedActionResult["finalStatus"] = verification.verified
    ? "VERIFIED"
    : "SUCCESSFUL";

  await prisma.workflowAction.update({
    where: { id: action.id },
    data: {
      status: verification.verified ? ActionStatus.VERIFIED : ActionStatus.SUCCESSFUL,
      verificationEvidence: verification as unknown as Prisma.InputJsonValue,
      verifiedAt: verification.verified ? new Date(verification.checkedAt) : null,
    },
  });

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: verification.verified ? "MCP_ACTION_VERIFIED" : "MCP_ACTION_EXECUTED_UNVERIFIED",
    entityType: "WorkflowAction",
    entityId: action.id,
    executionMode: execution.executionMode,
    metadata: {
      toolName: action.toolName,
      idempotencyKey: action.idempotencyKey,
      verified: verification.verified,
      observedState: verification.observedState,
    },
  });

  return {
    actionId: action.id,
    finalStatus,
    execution,
    verification,
  };
}
