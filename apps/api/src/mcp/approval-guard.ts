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

export async function assertActionApproved(params: {
  workflowId: string;
  workflowActionId: string;
  toolName: string;
  inputPayload: unknown;
}) {
  const expectedHash = computeActionPlanHash({
    actionId: params.workflowActionId,
    toolName: params.toolName,
    inputPayload: params.inputPayload,
  });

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

  if (approval.approvedPlanHash && approval.approvedPlanHash !== expectedHash) {
    throw new AppError(
      409,
      "APPROVAL_STALE",
      "Action payload changed after approval; re-approval is required"
    );
  }

  return approval;
}
