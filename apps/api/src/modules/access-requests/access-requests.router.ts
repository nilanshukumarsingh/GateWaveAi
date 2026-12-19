import { AccessRequestStatus, AccessStatus, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { evaluateTemporaryAccess } from "../../ai/ai.service.js";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { createNotification } from "../notifications/notifications.service.js";
import { processExpiredTemporaryAccess } from "./access-expiry.service.js";

export const accessRequestsRouter = Router();
accessRequestsRouter.use(authenticate, organizationScope);

const DEFAULT_ACCESS_POLICY = {
  defaultGrantDurationHours: 168,
  maxTemporaryGrantDays: 90,
  highRiskMaxDurationHours: 8,
  approvalWindowDays: 30,
};

function enforceAccessDurationPolicy(input: {
  durationMs: number;
  requestedPermission: string;
  applicationRisk: string;
  policy: typeof DEFAULT_ACCESS_POLICY;
  statusCode?: number;
}) {
  const statusCode = input.statusCode ?? 400;
  if (input.durationMs > input.policy.maxTemporaryGrantDays * 86_400_000) {
    throw new AppError(
      statusCode,
      "ACCESS_DURATION_EXCEEDS_ORG_POLICY",
      `Organization policy caps temporary access at ${input.policy.maxTemporaryGrantDays} days.`
    );
  }

  const elevated = input.requestedPermission.toUpperCase() === "ADMIN" || ["HIGH", "CRITICAL"].includes(input.applicationRisk);
  if (elevated && input.durationMs > input.policy.highRiskMaxDurationHours * 3_600_000) {
    throw new AppError(
      statusCode,
      "HIGH_RISK_ACCESS_DURATION_EXCEEDS_POLICY",
      `High-risk access is capped at ${input.policy.highRiskMaxDurationHours} hours by organization policy.`
    );
  }
}

function parseTemporaryAccessDuration(duration: string): number {
  const match = duration.match(/^\s*(\d{1,4})\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|week|weeks)\s*$/i);
  if (!match) {
    throw new AppError(400, "INVALID_ACCESS_DURATION", "Use a duration such as 4 hours, 7 days, or 2 weeks.");
  }
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier = unit.startsWith("m") ? 60_000 : unit.startsWith("h") ? 3_600_000 : unit.startsWith("w") ? 604_800_000 : 86_400_000;
  const durationMs = amount * multiplier;
  if (durationMs < 3_600_000 || durationMs > 90 * 86_400_000) {
    throw new AppError(400, "ACCESS_DURATION_OUT_OF_RANGE", "Temporary access must last between 1 hour and 90 days.");
  }
  return durationMs;
}

accessRequestsRouter.get("/", async (req, res, next) => {
  try {
    const where: Prisma.AccessRequestWhereInput = {
      employee: { organizationId: req.auth!.organizationId },
    };
    if (req.auth!.role === "EMPLOYEE") {
      where.employeeId = req.auth!.employeeId ?? "__none__";
    } else if (req.auth!.role === "MANAGER") {
      where.employee = {
        organizationId: req.auth!.organizationId,
        OR: [
          { id: req.auth!.employeeId ?? "__none__" },
          { managerId: req.auth!.employeeId ?? "__none__" },
        ],
      };
    }

    const [requests, applications] = await Promise.all([
      prisma.accessRequest.findMany({
        where,
        include: {
          employee: { select: { id: true, fullName: true, employeeCode: true, designation: true } },
          application: { select: { id: true, name: true, riskLevel: true } },
          approvals: {
            select: { id: true, requiredRole: true, status: true, decidedAt: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.application.findMany({
        where: { organizationId: req.auth!.organizationId },
        select: { id: true, name: true, riskLevel: true },
        orderBy: { name: "asc" },
      }),
    ]);

    sendSuccess(res, { requests, applications });
  } catch (error) {
    next(error);
  }
});

accessRequestsRouter.post("/", async (req, res, next) => {
  try {
    const body = z
      .object({
        employeeId: z.string().uuid().optional(),
        applicationId: z.string().uuid(),
        resourceName: z.string().trim().min(2).max(160),
        requestedPermission: z.string().trim().min(2).max(60),
        justification: z.string().trim().min(5).max(500),
        duration: z.string().trim().min(2).max(60),
      })
      .parse(req.body);

    const targetEmployeeId =
      req.auth!.role === "EMPLOYEE"
        ? req.auth!.employeeId
        : (body.employeeId ?? req.auth!.employeeId);

    if (!targetEmployeeId) {
      throw new AppError(400, "EMPLOYEE_PROFILE_REQUIRED", "No employee profile linked to account");
    }

    const [employee, app] = await Promise.all([
      prisma.employee.findFirst({
        where: { id: targetEmployeeId, organizationId: req.auth!.organizationId },
        include: { manager: { select: { userId: true } } },
      }),
      prisma.application.findFirst({
        where: { id: body.applicationId, organizationId: req.auth!.organizationId },
      }),
    ]);

    if (!employee) throw new AppError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");
    if (!app) throw new AppError(404, "APPLICATION_NOT_FOUND", "Application not found");

    const now = new Date();
    const durationMs = parseTemporaryAccessDuration(body.duration);
    const savedPolicy = await prisma.organizationGovernanceSettings.findUnique({
      where: { organizationId: req.auth!.organizationId },
    });
    const policy = savedPolicy ?? DEFAULT_ACCESS_POLICY;
    enforceAccessDurationPolicy({
      durationMs,
      requestedPermission: body.requestedPermission,
      applicationRisk: app.riskLevel,
      policy,
    });
    // The request's approval window follows organization policy. Grant duration
    // starts only when IT provisions access after required approvals.
    const approvalDeadline = new Date(now.getTime() + policy.approvalWindowDays * 86_400_000);

    const aiEvaluation = await evaluateTemporaryAccess({
      organizationId: req.auth!.organizationId,
      role: req.auth!.role,
      applicationName: app.name,
      resourceName: body.resourceName,
      requestedPermission: body.requestedPermission,
      justification: body.justification,
      duration: body.duration,
    });

    const created = await prisma.$transaction(async (tx) => {
      const accessReq = await tx.accessRequest.create({
        data: {
          employeeId: employee.id,
          applicationId: app.id,
          resourceName: body.resourceName,
          requestedPermission: body.requestedPermission,
          justification: body.justification,
          duration: body.duration,
          expiresAt: approvalDeadline,
          aiEvaluation: aiEvaluation as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.approval.createMany({
        data: [
          {
            accessRequestId: accessReq.id,
            requestedById: req.auth!.userId,
            approverId: employee.manager?.userId ?? null,
            requiredRole: "MANAGER",
          },
          {
            accessRequestId: accessReq.id,
            requestedById: req.auth!.userId,
            requiredRole: "IT_ADMIN",
          },
        ],
      });

      await recordAuditLog(
        {
          organizationId: req.auth!.organizationId,
          actorId: req.auth!.userId,
          actorType: "USER",
          action: "ACCESS_REQUEST_CREATED",
          entityType: "AccessRequest",
          entityId: accessReq.id,
          metadata: { application: app.name, resourceName: body.resourceName, approvalDeadline },
        },
        tx
      );

      return accessReq;
    });

    await createNotification({
      organizationId: req.auth!.organizationId,
      targetRole: "IT_ADMIN",
      title: "New temporary access request",
      message: `${employee.fullName} requested ${body.requestedPermission} on ${app.name}.`,
      category: "ACCESS_REQUEST",
      entityType: "AccessRequest",
      entityId: created.id,
    });

    sendSuccess(res, { request: created, aiEvaluation }, 201);
  } catch (error) {
    next(error);
  }
});

accessRequestsRouter.post(
  "/:id/provision",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const result = await prisma.$transaction(async (tx) => {
        const accessReq = await tx.accessRequest.findFirst({
          where: { id, employee: { organizationId: req.auth!.organizationId } },
        });
        if (!accessReq) throw new AppError(404, "REQUEST_NOT_FOUND", "Access request not found");
        if (accessReq.status === AccessRequestStatus.EXPIRED) {
          throw new AppError(409, "REQUEST_EXPIRED", "This temporary access request has expired.");
        }
        if (accessReq.status !== AccessRequestStatus.APPROVED) {
          throw new AppError(403, "APPROVAL_REQUIRED", "Request must be approved before provisioning");
        }

        const now = new Date();
        if (accessReq.expiresAt && accessReq.expiresAt <= now) {
          const expired = await tx.accessRequest.updateMany({
            where: {
              id: accessReq.id,
              status: AccessRequestStatus.APPROVED,
              expiresAt: { lte: now },
            },
            data: { status: AccessRequestStatus.EXPIRED },
          });
          if (expired.count > 0) {
            await recordAuditLog(
              {
                organizationId: req.auth!.organizationId,
                actorId: req.auth!.userId,
                actorType: "USER",
                action: "TEMP_ACCESS_REQUEST_EXPIRED_BEFORE_PROVISION",
                entityType: "AccessRequest",
                entityId: accessReq.id,
                metadata: { expiresAt: accessReq.expiresAt },
              },
              tx
            );
          }
          return { expired: true as const };
        }

        const [currentPolicy, application] = await Promise.all([
          tx.organizationGovernanceSettings.findUnique({ where: { organizationId: req.auth!.organizationId } }),
          tx.application.findUnique({ where: { id: accessReq.applicationId }, select: { riskLevel: true } }),
        ]);
        const policy = currentPolicy ?? DEFAULT_ACCESS_POLICY;
        const durationMs = parseTemporaryAccessDuration(accessReq.duration);
        enforceAccessDurationPolicy({
          durationMs,
          requestedPermission: accessReq.requestedPermission,
          applicationRisk: application?.riskLevel ?? "MEDIUM",
          policy,
          statusCode: 409,
        });
        const grantExpiresAt = new Date(now.getTime() + durationMs);

        // Claim approval inside the transaction to prevent concurrent admin clicks
        // from creating duplicate grants. Expiry is checked again at claim time.
        const claimed = await tx.accessRequest.updateMany({
          where: {
            id: accessReq.id,
            status: AccessRequestStatus.APPROVED,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          data: { status: AccessRequestStatus.PROVISIONED, expiresAt: grantExpiresAt },
        });
        if (claimed.count === 0) {
          throw new AppError(409, "REQUEST_NOT_PROVISIONABLE", "Request changed or expired. Refresh and review its current status.");
        }

        const grant = await tx.employeeAccess.create({
          data: {
            employeeId: accessReq.employeeId,
            applicationId: accessReq.applicationId,
            resourceName: accessReq.resourceName,
            permissionLevel: accessReq.requestedPermission,
            status: AccessStatus.ACTIVE,
            expiresAt: grantExpiresAt,
          },
        });
        await recordAuditLog(
          {
            organizationId: req.auth!.organizationId,
            actorId: req.auth!.userId,
            actorType: "USER",
            action: "TEMP_ACCESS_PROVISIONED",
            entityType: "AccessRequest",
            entityId: accessReq.id,
            executionMode: "SANDBOX",
            metadata: { grantId: grant.id, expiresAt: grantExpiresAt },
          },
          tx
        );
        return { expired: false as const, request: { ...accessReq, status: AccessRequestStatus.PROVISIONED, expiresAt: grantExpiresAt }, grant };
      });

      if (result.expired) {
        throw new AppError(409, "REQUEST_EXPIRED", "This temporary access request expired before it could be provisioned.");
      }
      sendSuccess(res, { request: result.request, grant: result.grant });
    } catch (error) {
      next(error);
    }
  }
);

accessRequestsRouter.post(
  "/process-expired",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const result = await processExpiredTemporaryAccess(req.auth!.organizationId, req.auth!.userId);
      sendSuccess(res, {
        ...result,
        note: "Expired grants are marked inactive in GateWeave's sandbox ledger; provider access is not changed by this check.",
      });
    } catch (error) {
      next(error);
    }
  }
);
