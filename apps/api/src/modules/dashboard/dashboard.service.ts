import type { DashboardOverviewDto } from "@gateweave/shared";
import {
  AccessStatus,
  ApprovalStatus,
  HardwareStatus,
  LicenseStatus,
  LifecycleStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import type { AuthContext } from "../../types/express.js";

function normalizeMonthlySavings(costPerSeat: Prisma.Decimal, billingCycle: string): number {
  const numericCost = Number(costPerSeat.toString());
  const cycle = billingCycle.toUpperCase();
  if (cycle === "ANNUAL" || cycle === "YEARLY") {
    return Number((numericCost / 12).toFixed(2));
  }
  return Number(numericCost.toFixed(2));
}

export async function getDashboardOverview(auth: AuthContext): Promise<DashboardOverviewDto> {
  const scope: DashboardOverviewDto["scope"] =
    auth.role === "EMPLOYEE"
      ? "SELF"
      : auth.role === "MANAGER"
        ? "MANAGER_TEAM"
        : "ORGANIZATION";

  const employeeWhere: Prisma.EmployeeWhereInput = {
    organizationId: auth.organizationId,
  };

  if (scope === "SELF") {
    employeeWhere.id = auth.employeeId ?? "__none__";
  } else if (scope === "MANAGER_TEAM") {
    if (auth.employeeId) {
      employeeWhere.OR = [{ id: auth.employeeId }, { managerId: auth.employeeId }];
    } else {
      employeeWhere.id = "__none__";
    }
  }

  const scopedEmployees = await prisma.employee.findMany({
    where: employeeWhere,
    select: { id: true, lifecycleStatus: true },
  });

  const scopedIds = scopedEmployees.map((e) => e.id);
  const offboardingIds = scopedEmployees
    .filter((e) => e.lifecycleStatus === LifecycleStatus.OFFBOARDING)
    .map((e) => e.id);

  const [
    pendingApprovals,
    recordedActiveAccessGrants,
    assignedHardware,
    activeLicenses,
    offboardingLicenses,
    recentAuditRows,
  ] = await Promise.all([
    scope === "ORGANIZATION"
      ? prisma.approval.count({
          where: {
            status: ApprovalStatus.PENDING,
            requestedBy: { organizationId: auth.organizationId },
          },
        })
      : prisma.approval.count({
          where: {
            status: ApprovalStatus.PENDING,
            OR: [
              { approverId: auth.userId },
              { requestedById: auth.userId },
              ...(scopedIds.length > 0
                ? [{ workflow: { employeeId: { in: scopedIds } } }]
                : []),
            ],
          },
        }),
    prisma.employeeAccess.count({
      where: {
        employeeId: { in: scopedIds },
        status: AccessStatus.ACTIVE,
      },
    }),
    prisma.hardwareAsset.count({
      where: {
        organizationId: auth.organizationId,
        assignedEmployeeId: { in: scopedIds },
        status: { in: [HardwareStatus.ASSIGNED, HardwareStatus.RETURN_PENDING] },
      },
    }),
    prisma.licenseAssignment.count({
      where: {
        employeeId: { in: scopedIds },
        status: LicenseStatus.ACTIVE,
      },
    }),
    offboardingIds.length > 0
      ? prisma.licenseAssignment.findMany({
          where: {
            employeeId: { in: offboardingIds },
            status: LicenseStatus.ACTIVE,
          },
          include: {
            subscription: {
              select: { costPerSeat: true, currency: true, billingCycle: true },
            },
          },
        })
      : Promise.resolve([]),
    prisma.auditLog.findMany({
      where: {
        organizationId: auth.organizationId,
        ...(scope === "SELF"
          ? {
              OR: [
                { actorId: auth.userId },
                ...(auth.employeeId ? [{ entityId: auth.employeeId }] : []),
              ],
            }
          : scope === "MANAGER_TEAM"
            ? {
                OR: [
                  { actorId: auth.userId },
                  ...(scopedIds.length > 0 ? [{ entityId: { in: scopedIds } }] : []),
                ],
              }
            : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        actorId: true,
        actorType: true,
        executionMode: true,
        createdAt: true,
      },
    }),
  ]);

  const potentialSavings: Record<string, number> = {};
  for (const lic of offboardingLicenses) {
    const currency = lic.subscription.currency;
    const monthly = normalizeMonthlySavings(
      lic.subscription.costPerSeat,
      lic.subscription.billingCycle
    );
    potentialSavings[currency] = Number(((potentialSavings[currency] ?? 0) + monthly).toFixed(2));
  }

  return {
    scope,
    metrics: {
      totalEmployees: scopedEmployees.length,
      activeEmployees: scopedEmployees.filter((e) => e.lifecycleStatus === LifecycleStatus.ACTIVE)
        .length,
      upcomingHires: scopedEmployees.filter(
        (e) => e.lifecycleStatus === LifecycleStatus.PRE_BOARDING
      ).length,
      onboardingEmployees: scopedEmployees.filter(
        (e) => e.lifecycleStatus === LifecycleStatus.ONBOARDING
      ).length,
      offboardingEmployees: offboardingIds.length,
      pendingApprovals,
      recordedActiveAccessGrants,
      assignedHardware,
      activeSoftwareLicenses: activeLicenses,
      potentialMonthlyLicenseSavings: potentialSavings,
    },
    recentAuditActivity: recentAuditRows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
