import { ExecutionMode } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const auditRouter = Router();
auditRouter.use(
  authenticate,
  organizationScope,
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER")
);

auditRouter.get("/", async (req, res, next) => {
  try {
    const action = typeof req.query.action === "string" ? req.query.action.trim() : "";
    const entityType = typeof req.query.entityType === "string" ? req.query.entityType.trim() : "";
    const executionMode =
      typeof req.query.executionMode === "string" &&
      (req.query.executionMode === "LIVE" || req.query.executionMode === "SANDBOX")
        ? (req.query.executionMode as ExecutionMode)
        : undefined;

    const logs = await prisma.auditLog.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
        ...(entityType ? { entityType } : {}),
        ...(executionMode ? { executionMode } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    sendSuccess(res, { logs });
  } catch (error) {
    next(error);
  }
});

auditRouter.get("/export", async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { organizationId: req.auth!.organizationId },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const header = "id,createdAt,actorId,actorType,action,entityType,entityId,executionMode\n";
    const rows = logs
      .map((l) =>
        [
          l.id,
          l.createdAt.toISOString(),
          l.actorId ?? "",
          l.actorType,
          l.action,
          l.entityType,
          l.entityId,
          l.executionMode ?? "",
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="gateweave-audit-logs.csv"');
    res.send(header + rows);
  } catch (error) {
    next(error);
  }
});
