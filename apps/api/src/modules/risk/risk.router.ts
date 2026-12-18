import { AccessStatus, ActionStatus, HardwareStatus, LicenseStatus, LifecycleStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";

export const riskRouter = Router();
riskRouter.use(authenticate, organizationScope);

riskRouter.get("/", async (req, res, next) => {
  try {
    const severity = typeof req.query.severity === "string" ? req.query.severity : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;

    const findings = await prisma.riskFinding.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        ...(severity ? { severity: severity as never } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        employee: {
          select: { id: true, fullName: true, employeeCode: true, lifecycleStatus: true },
        },
      },
      orderBy: { detectedAt: "desc" },
    });

    sendSuccess(res, { findings });
  } catch (error) {
    next(error);
  }
});

riskRouter.post(
  "/scan",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const orgId = req.auth!.organizationId;
      const now = new Date();

      const [
        offboardedWithAccess,
        expiredTempAccess,
        failedActions,
        unreturnedHardware,
        reclaimableLicenses,
      ] = await Promise.all([
        prisma.employeeAccess.findMany({
          where: {
            status: AccessStatus.ACTIVE,
            employee: {
              organizationId: orgId,
              lifecycleStatus: { in: [LifecycleStatus.OFFBOARDING, LifecycleStatus.OFFBOARDED] },
            },
          },
          include: {
            employee: { select: { id: true, fullName: true, lifecycleStatus: true } },
            application: { select: { name: true, riskLevel: true } },
          },
        }),
        prisma.employeeAccess.findMany({
          where: {
            status: AccessStatus.ACTIVE,
            expiresAt: { lt: now },
            employee: { organizationId: orgId },
          },
          include: {
            employee: { select: { id: true, fullName: true } },
            application: { select: { name: true } },
          },
        }),
        prisma.workflowAction.findMany({
          where: {
            status: ActionStatus.FAILED,
            workflow: { organizationId: orgId },
          },
          include: {
            workflow: {
              select: { employeeId: true, employee: { select: { fullName: true } } },
            },
          },
        }),
        prisma.hardwareAsset.findMany({
          where: {
            organizationId: orgId,
            status: { in: [HardwareStatus.ASSIGNED, HardwareStatus.RETURN_PENDING] },
            assignedEmployee: {
              lifecycleStatus: { in: [LifecycleStatus.OFFBOARDING, LifecycleStatus.OFFBOARDED] },
            },
          },
          include: { assignedEmployee: { select: { id: true, fullName: true } } },
        }),
        prisma.licenseAssignment.findMany({
          where: {
            status: LicenseStatus.ACTIVE,
            employee: {
              organizationId: orgId,
              lifecycleStatus: { in: [LifecycleStatus.OFFBOARDING, LifecycleStatus.OFFBOARDED] },
            },
          },
          include: {
            employee: { select: { id: true, fullName: true } },
            subscription: { include: { application: { select: { name: true } } } },
          },
        }),
      ]);

      const newFindings: Array<{
        organizationId: string;
        employeeId: string | null;
        title: string;
        severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
        category: string;
        affectedResource: string;
        detectionReason: string;
        evidenceSource: string;
        isConfirmed: boolean;
        recommendedAction: string;
      }> = [];

      for (const g of offboardedWithAccess) {
        newFindings.push({
          organizationId: orgId,
          employeeId: g.employee.id,
          title: `Active ${g.application.name} access for ${g.employee.lifecycleStatus} employee`,
          severity: g.application.riskLevel === "CRITICAL" ? "CRITICAL" : "HIGH",
          category: "ORPHANED_ACCESS",
          affectedResource: `${g.application.name}: ${g.resourceName}`,
          detectionReason: `${g.employee.fullName} is ${g.employee.lifecycleStatus} but holds ACTIVE ${g.permissionLevel} access.`,
          evidenceSource: "DATABASE_INVENTORY",
          isConfirmed: true,
          recommendedAction: "Initiate or execute verified offboarding revocation.",
        });
      }

      for (const g of expiredTempAccess) {
        newFindings.push({
          organizationId: orgId,
          employeeId: g.employee.id,
          title: `Expired temporary access still active`,
          severity: "HIGH",
          category: "EXPIRED_ACCESS",
          affectedResource: `${g.application.name}: ${g.resourceName}`,
          detectionReason: `Temporary grant expired at ${g.expiresAt?.toISOString()} and remains ACTIVE.`,
          evidenceSource: "DATABASE_INVENTORY",
          isConfirmed: true,
          recommendedAction: "Run temporary access expiry processor.",
        });
      }

      for (const a of failedActions) {
        newFindings.push({
          organizationId: orgId,
          employeeId: a.workflow.employeeId,
          title: `Unresolved workflow action failure: ${a.title}`,
          severity: "HIGH",
          category: "FAILED_REVOCATION",
          affectedResource: a.toolName ?? a.actionType,
          detectionReason: a.errorMessage ?? "Action execution failed.",
          evidenceSource: a.executionMode,
          isConfirmed: true,
          recommendedAction: "Retry action or complete manual review.",
        });
      }

      for (const hw of unreturnedHardware) {
        newFindings.push({
          organizationId: orgId,
          employeeId: hw.assignedEmployee?.id ?? null,
          title: `Unreturned hardware for departing employee`,
          severity: "MEDIUM",
          category: "UNRETURNED_HARDWARE",
          affectedResource: `${hw.name} (${hw.assetTag})`,
          detectionReason: `Hardware remains ${hw.status} for ${hw.assignedEmployee?.fullName ?? "departing employee"}.`,
          evidenceSource: "DATABASE_INVENTORY",
          isConfirmed: true,
          recommendedAction: "Confirm physical hardware return in IT Assets.",
        });
      }

      for (const lic of reclaimableLicenses) {
        newFindings.push({
          organizationId: orgId,
          employeeId: lic.employee.id,
          title: `Reclaimable ${lic.subscription.application.name} license`,
          severity: "LOW",
          category: "LICENSE_WASTE",
          affectedResource: lic.subscription.planName,
          detectionReason: `License assigned to ${lic.employee.fullName} (OFFBOARDING/OFFBOARDED).`,
          evidenceSource: "DATABASE_INVENTORY",
          isConfirmed: true,
          recommendedAction: "Reclaim internal seat assignment.",
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.riskFinding.deleteMany({
          where: { organizationId: orgId, status: "OPEN" },
        });
        if (newFindings.length > 0) {
          await tx.riskFinding.createMany({ data: newFindings });
        }
        await recordAuditLog(
          {
            organizationId: orgId,
            actorId: req.auth!.userId,
            actorType: "USER",
            action: "RISK_INTELLIGENCE_SCAN",
            entityType: "RiskFinding",
            entityId: orgId,
            metadata: { findingCount: newFindings.length },
          },
          tx
        );
      });

      const findings = await prisma.riskFinding.findMany({
        where: { organizationId: orgId },
        include: {
          employee: {
            select: { id: true, fullName: true, employeeCode: true, lifecycleStatus: true },
          },
        },
        orderBy: { detectedAt: "desc" },
      });

      sendSuccess(res, { findings, scannedAt: now.toISOString() });
    } catch (error) {
      next(error);
    }
  }
);

riskRouter.patch(
  "/:id/resolve",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      await prisma.riskFinding.updateMany({
        where: { id, organizationId: req.auth!.organizationId },
        data: { status: "RESOLVED", resolvedAt: new Date() },
      });
      sendSuccess(res, { resolved: true });
    } catch (error) {
      next(error);
    }
  }
);
