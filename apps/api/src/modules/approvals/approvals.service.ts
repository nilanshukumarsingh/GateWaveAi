import { AccessRequestStatus, ActionStatus, ApprovalStatus, Prisma, WorkflowStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../middleware/errorHandler.js";
import type { AuthContext } from "../../types/express.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { createNotification } from "../notifications/notifications.service.js";

export async function listApprovals(auth: AuthContext, statusFilter?: ApprovalStatus) {
  const now = new Date();
  const where: Prisma.ApprovalWhereInput = {
    requestedBy: { organizationId: auth.organizationId },
    AND: [
      {
        OR: [
          { accessRequestId: null },
          {
            accessRequest: {
              is: {
                status: { notIn: [AccessRequestStatus.EXPIRED, AccessRequestStatus.CANCELLED] },
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
              },
            },
          },
        ],
      },
    ],
  };

  if (statusFilter) {
    where.status = statusFilter;
  }

  if (auth.role === "MANAGER") {
    where.requiredRole = "MANAGER";
    where.OR = [
      { workflow: { employee: { managerId: auth.employeeId ?? "__none__" } } },
      { accessRequest: { employee: { managerId: auth.employeeId ?? "__none__" } } },
      { approverId: auth.userId },
    ];
  } else if (auth.role === "IT_ADMIN") {
    where.requiredRole = "IT_ADMIN";
  } else if (auth.role === "EMPLOYEE") {
    where.requestedById = auth.userId;
  }

  return prisma.approval.findMany({
    where,
    include: {
      requestedBy: { select: { id: true, fullName: true, email: true, role: true } },
      approver: { select: { id: true, fullName: true, email: true, role: true } },
      workflow: {
        select: {
          id: true,
          workflowType: true,
          status: true,
          riskLevel: true,
          riskScore: true,
          employee: { select: { id: true, fullName: true, employeeCode: true, designation: true } },
        },
      },
      accessRequest: {
        select: {
          id: true,
          resourceName: true,
          requestedPermission: true,
          duration: true,
          justification: true,
          application: { select: { name: true } },
          employee: { select: { id: true, fullName: true, employeeCode: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getApprovalById(auth: AuthContext, approvalId: string) {
  const approval = await prisma.approval.findFirst({
    where: {
      id: approvalId,
      requestedBy: { organizationId: auth.organizationId },
    },
    include: {
      requestedBy: { select: { id: true, fullName: true, email: true, role: true } },
      approver: { select: { id: true, fullName: true, email: true, role: true } },
      workflow: {
        include: {
          employee: { select: { id: true, fullName: true, managerId: true, employeeCode: true } },
          actions: { orderBy: { sequenceOrder: "asc" } },
        },
      },
      accessRequest: {
        include: {
          employee: { select: { id: true, fullName: true, managerId: true, employeeCode: true } },
          application: { select: { name: true } },
        },
      },
    },
  });

  if (!approval) {
    throw new AppError(404, "APPROVAL_NOT_FOUND", "Approval record not found");
  }

  if (auth.role === "EMPLOYEE" && approval.requestedById !== auth.userId) {
    throw new AppError(403, "FORBIDDEN", "Cannot view another user's approval");
  }

  return approval;
}

export async function decideApproval(
  auth: AuthContext,
  approvalId: string,
  decision: "APPROVED" | "REJECTED",
  comments?: string
) {
  const approval = await getApprovalById(auth, approvalId);

  const accessRequest = approval.accessRequest;
  const expiredAt = accessRequest?.expiresAt;
  const now = new Date();
  if (
    accessRequest &&
    (accessRequest.status === AccessRequestStatus.EXPIRED ||
      accessRequest.status === AccessRequestStatus.CANCELLED ||
      accessRequest.status === AccessRequestStatus.REJECTED ||
      (expiredAt != null && expiredAt <= now))
  ) {
    if (expiredAt && expiredAt <= now) {
      await prisma.$transaction(async (tx) => {
        const expired = await tx.accessRequest.updateMany({
          where: {
            id: accessRequest.id,
            status: { in: [AccessRequestStatus.PENDING, AccessRequestStatus.APPROVED] },
            expiresAt: { lte: now },
          },
          data: { status: AccessRequestStatus.EXPIRED },
        });
        if (expired.count > 0) {
          await recordAuditLog(
            {
              organizationId: auth.organizationId,
              actorId: auth.userId,
              actorType: "USER",
              action: "TEMP_ACCESS_REQUEST_EXPIRED_ON_APPROVAL_ATTEMPT",
              entityType: "AccessRequest",
              entityId: accessRequest.id,
              metadata: { expiresAt: expiredAt },
            },
            tx
          );
        }
      });
    }
    throw new AppError(409, "ACCESS_REQUEST_EXPIRED", "This temporary access request is no longer active. Submit a new request if access is still needed.");
  }

  if (approval.status !== ApprovalStatus.PENDING) {
    throw new AppError(409, "APPROVAL_ALREADY_DECIDED", `Approval is already ${approval.status}`);
  }

  // Enforce role match (ORG_ADMIN may not bypass separation unless matching role, or allow ORG_ADMIN only if requiredRole === ORG_ADMIN)
  if (auth.role !== approval.requiredRole && auth.role !== "ORG_ADMIN") {
    throw new AppError(
      403,
      "ROLE_MISMATCH",
      `This approval requires role ${approval.requiredRole}`
    );
  }

  // Enforce manager direct-report restriction
  if (auth.role === "MANAGER") {
    const targetManagerId =
      approval.workflow?.employee?.managerId ?? approval.accessRequest?.employee?.managerId;
    if (!auth.employeeId || targetManagerId !== auth.employeeId) {
      throw new AppError(
        403,
        "DIRECT_REPORT_REQUIRED",
        "Managers can only approve requests for their direct reports"
      );
    }
  }

  // Separation of duties applies to administrators too. Privileged users must
  // not approve their own access or lifecycle requests.
  if (approval.requestedById === auth.userId) {
    throw new AppError(
      403,
      "SELF_APPROVAL_FORBIDDEN",
      "Separation of duties prevents approving your own request"
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (approval.accessRequestId) {
      // Serialize the two approval legs through their parent request. Without
      // this lock, the same admin could race two concurrent approvals before
      // either decision becomes visible to the other transaction.
      const requestLock = await tx.accessRequest.updateMany({
        where: {
          id: approval.accessRequestId,
          status: { in: [AccessRequestStatus.PENDING, AccessRequestStatus.APPROVED] },
        },
        data: { updatedAt: new Date() },
      });
      if (requestLock.count === 0) {
        throw new AppError(409, "ACCESS_REQUEST_NOT_ACTIVE", "This access request is no longer awaiting approval.");
      }

      const priorDecision = await tx.approval.findFirst({
        where: {
          accessRequestId: approval.accessRequestId,
          id: { not: approval.id },
          approverId: auth.userId,
          status: { in: [ApprovalStatus.APPROVED, ApprovalStatus.REJECTED] },
        },
        select: { id: true },
      });
      if (priorDecision) {
        throw new AppError(
          403,
          "DUAL_APPROVAL_REQUIRES_TWO_PEOPLE",
          "A different authorized person must complete the second approval step."
        );
      }
    }

    const claim = await tx.approval.updateMany({
      where: { id: approval.id, status: ApprovalStatus.PENDING },
      data: {
        status: decision === "APPROVED" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED,
        approverId: auth.userId,
        comments: comments ?? null,
        decidedAt: new Date(),
      },
    });
    if (claim.count === 0) {
      throw new AppError(409, "APPROVAL_ALREADY_DECIDED", "This approval was already decided. Refresh and review the current status.");
    }
    const decided = await tx.approval.findUniqueOrThrow({ where: { id: approval.id } });

    if (approval.workflowId) {
      const siblingApprovals = await tx.approval.findMany({
        where: { workflowId: approval.workflowId },
      });

      const anyRejected = siblingApprovals.some((a) => a.status === ApprovalStatus.REJECTED);
      const allApproved =
        siblingApprovals.length > 0 &&
        siblingApprovals.every((a) => a.status === ApprovalStatus.APPROVED);

      if (anyRejected) {
        await tx.lifecycleWorkflow.update({
          where: { id: approval.workflowId },
          data: { status: WorkflowStatus.BLOCKED },
        });
      } else if (allApproved) {
        await tx.lifecycleWorkflow.update({
          where: { id: approval.workflowId },
          data: { status: WorkflowStatus.APPROVED },
        });
        await tx.workflowAction.updateMany({
          where: {
            workflowId: approval.workflowId,
            status: { in: [ActionStatus.PENDING, ActionStatus.AWAITING_APPROVAL] },
          },
          data: { status: ActionStatus.APPROVED },
        });
      }
    }

    if (approval.accessRequestId) {
      const reqSiblings = await tx.approval.findMany({
        where: { accessRequestId: approval.accessRequestId },
      });
      const anyRejected = reqSiblings.some((a) => a.status === ApprovalStatus.REJECTED);
      const allApproved =
        reqSiblings.length > 0 && reqSiblings.every((a) => a.status === ApprovalStatus.APPROVED);

      if (anyRejected) {
        await tx.accessRequest.update({
          where: { id: approval.accessRequestId },
          data: { status: "REJECTED" },
        });
      } else if (allApproved) {
        await tx.accessRequest.update({
          where: { id: approval.accessRequestId },
          data: { status: "APPROVED" },
        });
      }
    }

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: `APPROVAL_${decision}`,
        entityType: "Approval",
        entityId: approval.id,
        metadata: {
          requiredRole: approval.requiredRole,
          workflowId: approval.workflowId,
          accessRequestId: approval.accessRequestId,
          comments,
        },
      },
      tx
    );

    return decided;
  });

  await createNotification({
    organizationId: auth.organizationId,
    userId: approval.requestedById,
    title: `Approval ${decision.toLowerCase()}`,
    message: `${auth.fullName} (${auth.role}) ${decision.toLowerCase()} ${approval.requiredRole} sign-off.`,
    category: "APPROVAL",
    entityType: approval.workflowId ? "LifecycleWorkflow" : "AccessRequest",
    entityId: approval.workflowId ?? approval.accessRequestId ?? approval.id,
  });

  return updated;
}
