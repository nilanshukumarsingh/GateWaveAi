import { INTEGRATION_PROVIDERS } from "@gateweave/shared";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";

export const mappingsRouter = Router();
mappingsRouter.use(authenticate, organizationScope);

mappingsRouter.get(
  "/",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const employeeId = typeof req.query.employeeId === "string" ? req.query.employeeId : undefined;
      const mappings = await prisma.externalAccountMapping.findMany({
        where: {
          organizationId: req.auth!.organizationId,
          ...(employeeId ? { employeeId } : {}),
        },
        include: {
          employee: { select: { id: true, fullName: true, employeeCode: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      sendSuccess(res, { mappings });
    } catch (error) {
      next(error);
    }
  }
);

mappingsRouter.post(
  "/",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          employeeId: z.string().uuid(),
          provider: z.enum(INTEGRATION_PROVIDERS),
          externalAccountId: z.string().trim().min(1).max(160),
          externalResourceId: z.string().trim().max(240).optional(),
          resourceLabel: z.string().trim().max(160).optional(),
        })
        .parse(req.body);

      const emp = await prisma.employee.findFirst({
        where: { id: body.employeeId, organizationId: req.auth!.organizationId },
      });
      if (!emp) throw new AppError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");

      const mapping = await prisma.externalAccountMapping.upsert({
        where: {
          organizationId_employeeId_provider_externalAccountId: {
            organizationId: req.auth!.organizationId,
            employeeId: body.employeeId,
            provider: body.provider,
            externalAccountId: body.externalAccountId,
          },
        },
        update: {
          externalResourceId: body.externalResourceId ?? null,
          resourceLabel: body.resourceLabel ?? null,
        },
        create: {
          organizationId: req.auth!.organizationId,
          employeeId: body.employeeId,
          provider: body.provider,
          externalAccountId: body.externalAccountId,
          externalResourceId: body.externalResourceId ?? null,
          resourceLabel: body.resourceLabel ?? null,
        },
      });

      await recordAuditLog({
        organizationId: req.auth!.organizationId,
        actorId: req.auth!.userId,
        actorType: "USER",
        action: "EXTERNAL_MAPPING_SAVED",
        entityType: "ExternalAccountMapping",
        entityId: mapping.id,
        metadata: { provider: body.provider, employeeId: body.employeeId },
      });

      sendSuccess(res, { mapping }, 201);
    } catch (error) {
      next(error);
    }
  }
);

mappingsRouter.delete(
  "/:id",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      await prisma.externalAccountMapping.deleteMany({
        where: { id, organizationId: req.auth!.organizationId },
      });
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);
