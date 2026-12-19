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

const DEFAULT_GOVERNANCE_SETTINGS = {
  organizationId: "",
  defaultGrantDurationHours: 168,
  maxTemporaryGrantDays: 90,
  highRiskMaxDurationHours: 8,
  approvalWindowDays: 30,
};

const governanceSettingsSchema = z
  .object({
    defaultGrantDurationHours: z.number().int().min(1).max(90 * 24),
    maxTemporaryGrantDays: z.number().int().min(1).max(90),
    highRiskMaxDurationHours: z.number().int().min(1).max(24),
    approvalWindowDays: z.number().int().min(1).max(30),
  })
  .refine((settings) => settings.defaultGrantDurationHours <= settings.maxTemporaryGrantDays * 24, {
    message: "Default grant duration cannot exceed the maximum temporary access duration.",
    path: ["defaultGrantDurationHours"],
  });

orgRouter.get("/governance-settings", async (req, res, next) => {
  try {
    const settings = await prisma.organizationGovernanceSettings.findUnique({
      where: { organizationId: req.auth!.organizationId },
    });
    sendSuccess(res, {
      settings: settings ?? { ...DEFAULT_GOVERNANCE_SETTINGS, organizationId: req.auth!.organizationId },
      twoPersonApprovalRequired: true,
    });
  } catch (error) {
    next(error);
  }
});

orgRouter.patch(
  "/governance-settings",
  authorizeRoles("ORG_ADMIN"),
  async (req, res, next) => {
    try {
      const values = governanceSettingsSchema.parse(req.body);
      const settings = await prisma.$transaction(async (tx) => {
        const previous = await tx.organizationGovernanceSettings.findUnique({
          where: { organizationId: req.auth!.organizationId },
        });
        const updated = await tx.organizationGovernanceSettings.upsert({
          where: { organizationId: req.auth!.organizationId },
          create: { organizationId: req.auth!.organizationId, ...values },
          update: values,
        });
        await recordAuditLog(
          {
            organizationId: req.auth!.organizationId,
            actorId: req.auth!.userId,
            actorType: "USER",
            action: "GOVERNANCE_POLICY_UPDATED",
            entityType: "OrganizationGovernanceSettings",
            entityId: req.auth!.organizationId,
            metadata: { previous, current: updated },
          },
          tx
        );
        return updated;
      });
      sendSuccess(res, { settings, twoPersonApprovalRequired: true });
    } catch (error) {
      next(error);
    }
  }
);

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
