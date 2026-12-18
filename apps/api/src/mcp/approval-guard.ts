import crypto from "node:crypto";
import { ApprovalStatus } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { AppError } from "../middleware/errorHandler.js";

export function computeActionPlanHash(params: {
  actionId: string;
  toolName: string;
  inputPayload: unknown;
}): string {
  const canonical = JSON.stringify({
    actionId: params.actionId,
    toolName: params.toolName,
    inputPayload: params.inputPayload ?? {},
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function computeWorkflowPlanHash(
  actions: Array<{
    id: string;
    toolName: string | null;
    inputPayload: unknown;
    sequenceOrder: number;
  }>
): string {
  const ordered = [...actions]
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
    .map((a) => ({
      id: a.id,
      toolName: a.toolName,
      inputPayload: a.inputPayload ?? {},
      sequenceOrder: a.sequenceOrder,
    }));
  return crypto.createHash("sha256").update(JSON.stringify(ordered)).digest("hex");
}

export async function assertActionApproved(params: {
  workflowId: string;
  workflowActionId: string;
  toolName: string;
  inputPayload: unknown;
}) {
  const approval = await prisma.approval.findFirst({
    where: {
      status: ApprovalStatus.APPROVED,
      OR: [
        { workflowActionId: params.workflowActionId },
        { workflowId: params.workflowId },
      ],
    },
    orderBy: { decidedAt: "desc" },
  });

  if (!approval) {
    throw new AppError(
      403,
      "APPROVAL_REQUIRED",
      "Consequential write action requires an approved authorization record"
    );
  }

  if (approval.workflowActionId === params.workflowActionId && approval.approvedPlanHash) {
    const expectedActionHash = computeActionPlanHash({
      actionId: params.workflowActionId,
      toolName: params.toolName,
      inputPayload: params.inputPayload,
    });
    if (approval.approvedPlanHash !== expectedActionHash) {
      throw new AppError(
        409,
        "APPROVAL_STALE",
        "Action payload changed after approval; re-approval is required"
      );
    }
  } else if (approval.workflowId === params.workflowId && approval.approvedPlanHash) {
    const actions = await prisma.workflowAction.findMany({
      where: { workflowId: params.workflowId },
      select: { id: true, toolName: true, inputPayload: true, sequenceOrder: true },
    });
    const expectedWorkflowHash = computeWorkflowPlanHash(actions);
    if (approval.approvedPlanHash !== expectedWorkflowHash) {
      throw new AppError(
        409,
        "APPROVAL_STALE",
        "Workflow action plan changed after approval; re-approval is required"
      );
    }
  }

  return approval;
}
