import { USER_ROLES } from "@gateweave/shared";
import { Router } from "express";
import { z } from "zod";
import { isGeminiConfigured, getGeminiModelName } from "../../ai/client.js";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";

export const orgRouter = Router();
orgRouter.use(authenticate, organizationScope);

orgRouter.get("/applications", async (req, res, next) => {
  try {
    const applications = await prisma.application.findMany({
      where: { organizationId: req.auth!.organizationId },
      include: {
        integration: { select: { provider: true, connectionStatus: true, executionMode: true } },
        _count: { select: { employeeAccess: true, subscriptions: true } },
      },
      orderBy: { name: "asc" },
    });
    sendSuccess(res, { applications });
  } catch (error) {
    next(error);
  }
});

orgRouter.get("/ai-status", (_req, res) => {
  sendSuccess(res, {
    configured: isGeminiConfigured(),
    model: isGeminiConfigured() ? getGeminiModelName() : "AI_NOT_CONFIGURED",
    mode: isGeminiConfigured() ? "GEMINI" : "DETERMINISTIC_DEMO",
  });
});

orgRouter.get(
  "/users",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const users = await prisma.user.findMany({
        where: { organizationId: req.auth!.organizationId },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { fullName: "asc" },
      });
      sendSuccess(res, { users });
    } catch (error) {
      next(error);
    }
  }
);

orgRouter.patch(
  "/users/:id/role",
  authorizeRoles("ORG_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const { role, isActive } = z
        .object({
          role: z.enum(USER_ROLES).optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);

      await prisma.user.updateMany({
        where: { id, organizationId: req.auth!.organizationId },
        data: {
          ...(role !== undefined ? { role } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
      });

      await recordAuditLog({
        organizationId: req.auth!.organizationId,
        actorId: req.auth!.userId,
        actorType: "USER",
        action: "USER_ROLE_UPDATED",
        entityType: "User",
        entityId: id,
        metadata: { role, isActive },
      });

      sendSuccess(res, { updated: true });
    } catch (error) {
      next(error);
    }
  }
);
