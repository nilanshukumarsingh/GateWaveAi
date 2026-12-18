import type {
  DigitalFootprintDto,
  EmployeeDetailDto,
  EmployeeSummaryDto,
} from "@gateweave/shared";
import { AccessStatus, HardwareStatus, LicenseStatus, Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../middleware/errorHandler.js";
import type { AuthContext } from "../../types/express.js";
import { recordAuditLog } from "../audit/audit.service.js";
import type {
  CreateEmployeeInput,
  ListEmployeesQuery,
  UpdateEmployeeInput,
} from "./employees.schema.js";

function normalizeMonthlySavings(costPerSeat: Prisma.Decimal, billingCycle: string): number {
  const numericCost = Number(costPerSeat.toString());
  const cycle = billingCycle.toUpperCase();
  if (cycle === "ANNUAL" || cycle === "YEARLY") {
    return Number((numericCost / 12).toFixed(2));
  }
  return Number(numericCost.toFixed(2));
}

async function assertEmployeeReadable(auth: AuthContext, targetEmployeeId: string) {
  const employee = await prisma.employee.findFirst({
    where: {
      id: targetEmployeeId,
      organizationId: auth.organizationId,
    },
    include: {
      department: { select: { id: true, name: true } },
      manager: { select: { id: true, fullName: true, email: true } },
      buddy: { select: { id: true, fullName: true, email: true } },
    },
  });

  if (!employee) {
    throw new AppError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");
  }

  if (auth.role === "EMPLOYEE") {
    if (employee.id !== auth.employeeId) {
      throw new AppError(403, "FORBIDDEN", "You can only view your own employee record");
    }
  } else if (auth.role === "MANAGER") {
    const isSelf = employee.id === auth.employeeId;
    const isDirectReport = Boolean(auth.employeeId && employee.managerId === auth.employeeId);
    if (!isSelf && !isDirectReport) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Managers can only view their own record and direct reports"
      );
    }
  }

  return employee;
}

async function validateOrgRelations(
  organizationId: string,
  refs: {
    departmentId?: string;
    managerId?: string | null;
    buddyId?: string | null;
  },
  selfEmployeeId?: string
) {
  if (refs.departmentId) {
    const dept = await prisma.department.findFirst({
      where: { id: refs.departmentId, organizationId },
      select: { id: true },
    });
    if (!dept) {
      throw new AppError(400, "INVALID_DEPARTMENT", "Department does not belong to this organization");
    }
  }

  if (refs.managerId) {
    if (selfEmployeeId && refs.managerId === selfEmployeeId) {
      throw new AppError(400, "INVALID_MANAGER", "An employee cannot be their own manager");
    }
    const mgr = await prisma.employee.findFirst({
      where: { id: refs.managerId, organizationId },
      select: { id: true },
    });
    if (!mgr) {
      throw new AppError(400, "INVALID_MANAGER", "Manager does not belong to this organization");
    }
  }

  if (refs.buddyId) {
    if (selfEmployeeId && refs.buddyId === selfEmployeeId) {
      throw new AppError(400, "INVALID_BUDDY", "An employee cannot be their own buddy");
    }
    const buddy = await prisma.employee.findFirst({
      where: { id: refs.buddyId, organizationId },
      select: { id: true },
    });
    if (!buddy) {
      throw new AppError(400, "INVALID_BUDDY", "Buddy does not belong to this organization");
    }
  }
}

export async function listEmployees(auth: AuthContext, query: ListEmployeesQuery) {
  const where: Prisma.EmployeeWhereInput = {
    organizationId: auth.organizationId,
  };

  if (auth.role === "EMPLOYEE") {
    where.id = auth.employeeId ?? "__none__";
  } else if (auth.role === "MANAGER") {
    if (auth.employeeId) {
      where.OR = [{ id: auth.employeeId }, { managerId: auth.employeeId }];
    } else {
      where.id = "__none__";
    }
  }

  if (query.departmentId) {
    where.departmentId = query.departmentId;
  }
  if (query.lifecycleStatus) {
    where.lifecycleStatus = query.lifecycleStatus;
  }
  if (query.designation) {
    where.designation = { contains: query.designation, mode: "insensitive" };
  }
  if (query.search) {
    const searchFilter: Prisma.EmployeeWhereInput = {
      OR: [
        { fullName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        { employeeCode: { contains: query.search, mode: "insensitive" } },
      ],
    };
    where.AND = where.AND
      ? [...(Array.isArray(where.AND) ? where.AND : [where.AND]), searchFilter]
      : [searchFilter];
  }

  const orderBy: Prisma.EmployeeOrderByWithRelationInput =
    query.sortBy === "joiningDate"
      ? { joiningDate: query.sortOrder }
      : { fullName: query.sortOrder };

  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    prisma.employee.count({ where }),
    prisma.employee.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      include: {
        department: { select: { id: true, name: true } },
        manager: { select: { id: true, fullName: true, email: true } },
      },
    }),
  ]);

  const employees: EmployeeSummaryDto[] = rows.map((emp) => ({
    id: emp.id,
    employeeCode: emp.employeeCode,
    fullName: emp.fullName,
    email: emp.email,
    designation: emp.designation,
    lifecycleStatus: emp.lifecycleStatus,
    joiningDate: emp.joiningDate.toISOString(),
    exitDate: emp.exitDate ? emp.exitDate.toISOString() : null,
    department: emp.department,
    manager: emp.manager,
  }));

  return {
    employees,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getEmployeeDetail(
  auth: AuthContext,
  employeeId: string
): Promise<EmployeeDetailDto> {
  const employee = await assertEmployeeReadable(auth, employeeId);

  const [activeAccessGrants, assignedHardware, activeLicenses, activeWorkflows] = await Promise.all([
    prisma.employeeAccess.count({
      where: { employeeId: employee.id, status: AccessStatus.ACTIVE },
    }),
    prisma.hardwareAsset.count({
      where: {
        assignedEmployeeId: employee.id,
        status: { in: [HardwareStatus.ASSIGNED, HardwareStatus.RETURN_PENDING] },
      },
    }),
    prisma.licenseAssignment.count({
      where: { employeeId: employee.id, status: LicenseStatus.ACTIVE },
    }),
    prisma.lifecycleWorkflow.count({
      where: {
        employeeId: employee.id,
        status: { notIn: ["COMPLETED", "CANCELLED"] },
      },
    }),
  ]);

  return {
    id: employee.id,
    organizationId: employee.organizationId,
    userId: employee.userId,
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    email: employee.email,
    designation: employee.designation,
    lifecycleStatus: employee.lifecycleStatus,
    joiningDate: employee.joiningDate.toISOString(),
    exitDate: employee.exitDate ? employee.exitDate.toISOString() : null,
    department: employee.department,
    manager: employee.manager,
    buddy: employee.buddy,
    resourceCounts: {
      activeAccessGrants,
      assignedHardware,
      activeLicenses,
      activeWorkflows,
    },
    createdAt: employee.createdAt.toISOString(),
    updatedAt: employee.updatedAt.toISOString(),
  };
}

export async function createEmployee(
  auth: AuthContext,
  input: CreateEmployeeInput
): Promise<EmployeeDetailDto> {
  await validateOrgRelations(auth.organizationId, {
    departmentId: input.departmentId,
    managerId: input.managerId,
    buddyId: input.buddyId,
  });

  const existingDuplicate = await prisma.employee.findFirst({
    where: {
      organizationId: auth.organizationId,
      OR: [{ employeeCode: input.employeeCode }, { email: input.email }],
    },
    select: { employeeCode: true, email: true },
  });

  if (existingDuplicate) {
    throw new AppError(
      409,
      "DUPLICATE_EMPLOYEE",
      existingDuplicate.employeeCode === input.employeeCode
        ? `Employee code '${input.employeeCode}' already exists in this organization`
        : `Employee email '${input.email}' already exists in this organization`
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const emp = await tx.employee.create({
      data: {
        organizationId: auth.organizationId,
        employeeCode: input.employeeCode,
        fullName: input.fullName,
        email: input.email,
        designation: input.designation,
        departmentId: input.departmentId,
        managerId: input.managerId ?? null,
        buddyId: input.buddyId ?? null,
        joiningDate: input.joiningDate,
        exitDate: input.exitDate ?? null,
      },
    });

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "EMPLOYEE_CREATED",
        entityType: "Employee",
        entityId: emp.id,
        metadata: {
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          designation: emp.designation,
          departmentId: emp.departmentId,
        },
      },
      tx
    );

    return emp;
  });

  return getEmployeeDetail(auth, created.id);
}

export async function updateEmployee(
  auth: AuthContext,
  employeeId: string,
  input: UpdateEmployeeInput
): Promise<EmployeeDetailDto> {
  const existing = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: auth.organizationId },
  });

  if (!existing) {
    throw new AppError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");
  }

  await validateOrgRelations(
    auth.organizationId,
    {
      departmentId: input.departmentId,
      managerId: input.managerId,
      buddyId: input.buddyId,
    },
    employeeId
  );

  let parsedExitDate: Date | null | undefined = undefined;
  if (input.exitDate !== undefined) {
    if (input.exitDate === null) {
      parsedExitDate = null;
    } else {
      const d = new Date(input.exitDate);
      if (Number.isNaN(d.getTime())) {
        throw new AppError(400, "INVALID_DATE", "Invalid exitDate format");
      }
      parsedExitDate = d;
    }
  }

  const effectiveJoiningDate = input.joiningDate ?? existing.joiningDate;
  const effectiveExitDate = parsedExitDate !== undefined ? parsedExitDate : existing.exitDate;
  if (effectiveExitDate && effectiveExitDate < effectiveJoiningDate) {
    throw new AppError(400, "INVALID_DATES", "Exit date cannot be earlier than joining date");
  }

  if (input.email && input.email !== existing.email) {
    const emailTaken = await prisma.employee.findFirst({
      where: {
        organizationId: auth.organizationId,
        email: input.email,
        id: { not: employeeId },
      },
      select: { id: true },
    });
    if (emailTaken) {
      throw new AppError(409, "DUPLICATE_EMAIL", "Another employee already uses this email");
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.designation !== undefined ? { designation: input.designation } : {}),
        ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
        ...(input.managerId !== undefined ? { managerId: input.managerId } : {}),
        ...(input.buddyId !== undefined ? { buddyId: input.buddyId } : {}),
        ...(input.joiningDate !== undefined ? { joiningDate: input.joiningDate } : {}),
        ...(parsedExitDate !== undefined ? { exitDate: parsedExitDate } : {}),
      },
    });

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "EMPLOYEE_UPDATED",
        entityType: "Employee",
        entityId: employeeId,
        metadata: {
          updatedFields: Object.keys(input),
        },
      },
      tx
    );
  });

  return getEmployeeDetail(auth, employeeId);
}

export async function getEmployeeDigitalFootprint(
  auth: AuthContext,
  employeeId: string
): Promise<DigitalFootprintDto> {
  const employee = await assertEmployeeReadable(auth, employeeId);

  const [accessRows, hardwareRows, licenseRows, workflowRows] = await Promise.all([
    prisma.employeeAccess.findMany({
      where: { employeeId: employee.id },
      include: {
        application: {
          include: {
            integration: {
              select: { provider: true, executionMode: true },
            },
          },
        },
      },
      orderBy: { grantedAt: "desc" },
    }),
    prisma.hardwareAsset.findMany({
      where: { assignedEmployeeId: employee.id },
      orderBy: { assignedAt: "desc" },
    }),
    prisma.licenseAssignment.findMany({
      where: { employeeId: employee.id },
      include: {
        subscription: {
          include: {
            application: { select: { name: true } },
          },
        },
      },
      orderBy: { assignedAt: "desc" },
    }),
    prisma.lifecycleWorkflow.findMany({
      where: { employeeId: employee.id },
      include: {
        actions: { select: { status: true } },
        approvals: { select: { status: true } },
      },
      orderBy: { startedAt: "desc" },
    }),
  ]);

  const applicationAccess = accessRows.map((grant) => {
    const mode = grant.application.integration?.executionMode;
    const dataSource: DigitalFootprintDto["applicationAccess"][number]["dataSource"] =
      grant.verifiedAt && mode === "LIVE"
        ? "LIVE_INTEGRATION_EVIDENCE"
        : mode === "SANDBOX"
          ? "SANDBOX_DATA"
          : "DATABASE_INVENTORY";

    return {
      id: grant.id,
      applicationName: grant.application.name,
      provider: grant.application.integration?.provider ?? null,
      externalAccountId: grant.externalAccountId,
      externalResourceId: grant.externalResourceId,
      resourceName: grant.resourceName,
      permissionLevel: grant.permissionLevel,
      accessStatus: grant.status,
      riskLevel: grant.application.riskLevel,
      expiresAt: grant.expiresAt ? grant.expiresAt.toISOString() : null,
      verifiedAt: grant.verifiedAt ? grant.verifiedAt.toISOString() : null,
      dataSource,
    };
  });

  const hardwareAssets = hardwareRows.map((hw) => ({
    id: hw.id,
    assetName: hw.name,
    assetTag: hw.assetTag,
    assetType: hw.assetType,
    assignmentStatus: hw.status,
    assignedAt: hw.assignedAt ? hw.assignedAt.toISOString() : null,
    returnedAt: hw.returnedAt ? hw.returnedAt.toISOString() : null,
    dataSource: "DATABASE_INVENTORY" as const,
  }));

  const softwareLicenses = licenseRows.map((lic) => ({
    id: lic.id,
    applicationName: lic.subscription.application.name,
    subscriptionPlan: lic.subscription.planName,
    assignmentStatus: lic.status,
    costPerSeat: lic.subscription.costPerSeat.toString(),
    currency: lic.subscription.currency,
    billingCycle: lic.subscription.billingCycle,
    dataSource: "DATABASE_INVENTORY" as const,
  }));

  const workflows = workflowRows.map((wf) => ({
    id: wf.id,
    workflowType: wf.workflowType,
    status: wf.status,
    riskLevel: wf.riskLevel,
    aiSummary: wf.aiSummary,
    startedAt: wf.startedAt.toISOString(),
    actionCounts: {
      pending: wf.actions.filter((a) => a.status === "PENDING" || a.status === "AWAITING_APPROVAL").length,
      pendingApprovals: wf.approvals.filter((ap) => ap.status === "PENDING").length,
      failed: wf.actions.filter((a) => a.status === "FAILED").length,
      verified: wf.actions.filter((a) => a.status === "VERIFIED").length,
    },
  }));

  const activeGrants = accessRows.filter((g) => g.status === AccessStatus.ACTIVE);
  const uniqueActiveApps = new Set(activeGrants.map((g) => g.applicationId));
  const highRiskActiveGrants = activeGrants.filter(
    (g) => g.application.riskLevel === "HIGH" || g.application.riskLevel === "CRITICAL"
  );
  const assignedHwCount = hardwareRows.filter(
    (hw) => hw.status === HardwareStatus.ASSIGNED || hw.status === HardwareStatus.RETURN_PENDING
  ).length;
  const activeLicenses = licenseRows.filter((l) => l.status === LicenseStatus.ACTIVE);
  const pendingWorkflowActions = workflows.reduce((acc, wf) => acc + wf.actionCounts.pending, 0);

  const savingsByCurrency: Record<string, number> = {};
  for (const lic of activeLicenses) {
    const currency = lic.subscription.currency;
    const monthly = normalizeMonthlySavings(
      lic.subscription.costPerSeat,
      lic.subscription.billingCycle
    );
    savingsByCurrency[currency] = Number(((savingsByCurrency[currency] ?? 0) + monthly).toFixed(2));
  }

  return {
    employee: {
      id: employee.id,
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      email: employee.email,
      designation: employee.designation,
      lifecycleStatus: employee.lifecycleStatus,
    },
    dataOriginNote:
      "Recorded database inventory and SANDBOX data only. Not a live external API scan or independently verified revocation.",
    applicationAccess,
    hardwareAssets,
    softwareLicenses,
    workflows,
    summary: {
      totalAssignedApplications: uniqueActiveApps.size,
      activeAccessGrants: activeGrants.length,
      highRiskAccessGrants: highRiskActiveGrants.length,
      assignedHardware: assignedHwCount,
      activeSoftwareLicenses: activeLicenses.length,
      pendingWorkflowActions,
      potentialMonthlyLicenseSavings: savingsByCurrency,
    },
  };
}
