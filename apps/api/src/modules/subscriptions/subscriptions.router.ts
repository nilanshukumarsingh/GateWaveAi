import { LicenseStatus, LifecycleStatus, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";

export const subscriptionsRouter = Router();
subscriptionsRouter.use(authenticate, organizationScope);

function toMonthlyCost(costPerSeat: Prisma.Decimal, billingCycle: string): number {
  const n = Number(costPerSeat.toString());
  const c = billingCycle.toUpperCase();
  return c === "ANNUAL" || c === "YEARLY" ? n / 12 : n;
}

subscriptionsRouter.get("/", async (req, res, next) => {
  try {
    const subs = await prisma.subscription.findMany({
      where: { organizationId: req.auth!.organizationId },
      include: {
        application: { select: { id: true, name: true, ownerDepartment: true } },
        licenseAssignments: {
          include: {
            employee: {
              select: { id: true, fullName: true, employeeCode: true, lifecycleStatus: true },
            },
          },
        },
      },
      orderBy: { planName: "asc" },
    });

    const monthlySpendByCurrency: Record<string, number> = {};
    const reclaimableSpendByCurrency: Record<string, number> = {};
    let totalSeats = 0;
    let assignedSeats = 0;

    const formatted = subs.map((s) => {
      const activeAssignments = s.licenseAssignments.filter((l) => l.status === LicenseStatus.ACTIVE);
      const reclaimable = activeAssignments.filter(
        (l) =>
          l.employee.lifecycleStatus === LifecycleStatus.OFFBOARDING ||
          l.employee.lifecycleStatus === LifecycleStatus.OFFBOARDED
      );

      const monthlyPerSeat = toMonthlyCost(s.costPerSeat, s.billingCycle);
      const monthlyTotal = monthlyPerSeat * s.totalSeats;
      const reclaimableMonthly = monthlyPerSeat * reclaimable.length;

      monthlySpendByCurrency[s.currency] = Number(
        ((monthlySpendByCurrency[s.currency] ?? 0) + monthlyTotal).toFixed(2)
      );
      reclaimableSpendByCurrency[s.currency] = Number(
        ((reclaimableSpendByCurrency[s.currency] ?? 0) + reclaimableMonthly).toFixed(2)
      );

      totalSeats += s.totalSeats;
      assignedSeats += activeAssignments.length;

      return {
        id: s.id,
        application: s.application,
        planName: s.planName,
        totalSeats: s.totalSeats,
        assignedSeats: activeAssignments.length,
        availableSeats: Math.max(0, s.totalSeats - activeAssignments.length),
        reclaimableCount: reclaimable.length,
        costPerSeat: s.costPerSeat.toString(),
        currency: s.currency,
        billingCycle: s.billingCycle,
        renewalDate: s.renewalDate.toISOString(),
        assignments: s.licenseAssignments,
      };
    });

    sendSuccess(res, {
      subscriptions: formatted,
      analytics: {
        totalSeats,
        assignedSeats,
        availableSeats: Math.max(0, totalSeats - assignedSeats),
        monthlySpendByCurrency,
        reclaimableSpendByCurrency,
        disclaimer:
          "Potential savings are internal seat allocation estimates only; vendor billing requires separate contract/vendor adjustment.",
      },
    });
  } catch (error) {
    next(error);
  }
});

subscriptionsRouter.post(
  "/",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          applicationId: z.string().uuid(),
          planName: z.string().trim().min(2).max(120),
          totalSeats: z.coerce.number().int().min(1),
          costPerSeat: z.coerce.number().min(0),
          currency: z.string().trim().length(3).default("USD"),
          billingCycle: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
          renewalDate: z.coerce.date(),
        })
        .parse(req.body);

      const sub = await prisma.subscription.create({
        data: {
          organizationId: req.auth!.organizationId,
          applicationId: body.applicationId,
          planName: body.planName,
          totalSeats: body.totalSeats,
          costPerSeat: new Prisma.Decimal(body.costPerSeat.toFixed(2)),
          currency: body.currency.toUpperCase(),
          billingCycle: body.billingCycle,
          renewalDate: body.renewalDate,
        },
      });
      sendSuccess(res, { subscription: sub }, 201);
    } catch (error) {
      next(error);
    }
  }
);

subscriptionsRouter.post(
  "/:id/assign",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const { employeeId } = z.object({ employeeId: z.string().uuid() }).parse(req.body);

      const existing = await prisma.licenseAssignment.findFirst({
        where: { subscriptionId: id, employeeId, status: LicenseStatus.ACTIVE },
      });
      if (existing) {
        throw new AppError(409, "DUPLICATE_LICENSE", "Employee already holds an active seat on this plan");
      }

      const assignment = await prisma.licenseAssignment.create({
        data: { subscriptionId: id, employeeId, status: LicenseStatus.ACTIVE },
      });
      sendSuccess(res, { assignment }, 201);
    } catch (error) {
      next(error);
    }
  }
);

subscriptionsRouter.post(
  "/assignments/:assignmentId/reclaim",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { assignmentId } = z.object({ assignmentId: z.string().uuid() }).parse(req.params);
      const assignment = await prisma.licenseAssignment.findFirst({
        where: { id: assignmentId, subscription: { organizationId: req.auth!.organizationId } },
      });
      if (!assignment) throw new AppError(404, "ASSIGNMENT_NOT_FOUND", "License assignment not found");

      const updated = await prisma.licenseAssignment.update({
        where: { id: assignment.id },
        data: { status: LicenseStatus.RECLAIMED, reclaimedAt: new Date() },
      });

      await recordAuditLog({
        organizationId: req.auth!.organizationId,
        actorId: req.auth!.userId,
        actorType: "USER",
        action: "LICENSE_RECLAIMED",
        entityType: "LicenseAssignment",
        entityId: assignment.id,
        executionMode: "SANDBOX",
        metadata: { note: "Internal seat reclaimed; vendor billing unchanged." },
      });

      sendSuccess(res, { assignment: updated });
    } catch (error) {
      next(error);
    }
  }
);
