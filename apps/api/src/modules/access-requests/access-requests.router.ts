import { AccessStatus, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { evaluateTemporaryAccess } from "../../ai/ai.service.js";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { createNotification } from "../notifications/notifications.service.js";

export const accessRequestsRouter = Router();
accessRequestsRouter.use(authenticate, organizationScope);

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
        expiresAt: z.coerce.date().optional(),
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

    const aiEvaluation = await evaluateTemporaryAccess({
      organizationId: req.auth!.organizationId,
      role: req.auth!.role,
      applicationName: app.name,
      resourceName: body.resourceName,
      requestedPermission: body.requestedPermission,
      justification: body.justification,
      duration: body.duration,
    });

    const expiresAt =
      body.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const created = await prisma.$transaction(async (tx) => {
      const accessReq = await tx.accessRequest.create({
        data: {
          employeeId: employee.id,
          applicationId: app.id,
          resourceName: body.resourceName,
          requestedPermission: body.requestedPermission,
          justification: body.justification,
          duration: body.duration,
          expiresAt,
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
          metadata: { application: app.name, resourceName: body.resourceName },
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
      const accessReq = await prisma.accessRequest.findFirst({
        where: { id, employee: { organizationId: req.auth!.organizationId } },
      });
      if (!accessReq) throw new AppError(404, "REQUEST_NOT_FOUND", "Access request not found");
      if (accessReq.status !== "APPROVED") {
        throw new AppError(403, "APPROVAL_REQUIRED", "Request must be approved before provisioning");
      }

      const [updatedReq, grant] = await prisma.$transaction(async (tx) => {
        const g = await tx.employeeAccess.create({
          data: {
            employeeId: accessReq.employeeId,
            applicationId: accessReq.applicationId,
            resourceName: accessReq.resourceName,
            permissionLevel: accessReq.requestedPermission,
            status: AccessStatus.ACTIVE,
            expiresAt: accessReq.expiresAt,
          },
        });
        const r = await tx.accessRequest.update({
          where: { id: accessReq.id },
          data: { status: "PROVISIONED" },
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
            metadata: { grantId: g.id, expiresAt: accessReq.expiresAt },
          },
          tx
        );
        return [r, g];
      });

      sendSuccess(res, { request: updatedReq, grant });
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
      const now = new Date();
      const expiredRequests = await prisma.accessRequest.findMany({
        where: {
          status: "PROVISIONED",
          expiresAt: { lt: now },
          employee: { organizationId: req.auth!.organizationId },
        },
      });

      let revokedCount = 0;
      for (const reqItem of expiredRequests) {
        await prisma.$transaction(async (tx) => {
          await tx.employeeAccess.updateMany({
            where: {
              employeeId: reqItem.employeeId,
              applicationId: reqItem.applicationId,
              resourceName: reqItem.resourceName,
              status: AccessStatus.ACTIVE,
              expiresAt: { lt: now },
            },
            data: { status: AccessStatus.EXPIRED, revokedAt: now },
          });
          await tx.accessRequest.update({
            where: { id: reqItem.id },
            data: { status: "EXPIRED" },
          });
          await recordAuditLog(
            {
              organizationId: req.auth!.organizationId,
              actorId: req.auth!.userId,
              actorType: "USER",
              action: "TEMP_ACCESS_EXPIRED",
              entityType: "AccessRequest",
              entityId: reqItem.id,
              executionMode: "SANDBOX",
              metadata: { expiredAt: reqItem.expiresAt },
            },
            tx
          );
        });
        revokedCount++;
      }

      sendSuccess(res, {
        processedAt: now.toISOString(),
        expiredCount: revokedCount,
        note: "Expiry processing runs on explicit authorized trigger while the backend is online.",
      });
    } catch (error) {
      next(error);
    }
  }
);
