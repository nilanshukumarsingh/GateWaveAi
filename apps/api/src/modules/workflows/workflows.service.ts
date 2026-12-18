import crypto from "node:crypto";
import {
  ActionStatus,
  LifecycleStatus,
  Prisma,
  WorkflowStatus,
  WorkflowType,
} from "@prisma/client";
import {
  analyzeOffboardingBlastRadius,
  planRoleTransition,
  recommendOnboardingBundle,
} from "../../ai/ai.service.js";
import { prisma } from "../../config/prisma.js";
import { computeWorkflowPlanHash } from "../../mcp/approval-guard.js";
import { executeApprovedWorkflowAction } from "../../mcp/execution.service.js";
import { verifyToolExecution } from "../../mcp/verification.service.js";
import { AppError } from "../../middleware/errorHandler.js";
import type { AuthContext } from "../../types/express.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { getEmployeeDigitalFootprint } from "../employees/employees.service.js";
import { scanEmployeeDigitalFootprint } from "../employees/footprint-scan.service.js";
import { createNotification } from "../notifications/notifications.service.js";

async function loadOrgWorkflow(organizationId: string, workflowId: string) {
  const workflow = await prisma.lifecycleWorkflow.findFirst({
    where: { id: workflowId, organizationId },
    include: {
      employee: {
        include: {
          department: { select: { id: true, name: true } },
          manager: { select: { id: true, fullName: true, email: true, userId: true } },
          buddy: { select: { id: true, fullName: true, email: true } },
        },
      },
      initiatedBy: { select: { id: true, fullName: true, email: true, role: true } },
      actions: { orderBy: { sequenceOrder: "asc" } },
      approvals: {
        include: {
          approver: { select: { id: true, fullName: true, email: true, role: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      onboardingTasks: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!workflow) {
    throw new AppError(404, "WORKFLOW_NOT_FOUND", "Lifecycle workflow not found");
  }
  return workflow;
}

export async function listWorkflows(
  auth: AuthContext,
  filters: { workflowType?: WorkflowType; status?: WorkflowStatus }
) {
  const where: Prisma.LifecycleWorkflowWhereInput = {
    organizationId: auth.organizationId,
  };
  if (filters.workflowType) where.workflowType = filters.workflowType;
  if (filters.status) where.status = filters.status;
  if (auth.role === "EMPLOYEE") {
    where.employeeId = auth.employeeId ?? "__none__";
  } else if (auth.role === "MANAGER") {
    where.employee = {
      OR: [
        { id: auth.employeeId ?? "__none__" },
        { managerId: auth.employeeId ?? "__none__" },
      ],
    };
  }

  return prisma.lifecycleWorkflow.findMany({
    where,
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          designation: true,
          lifecycleStatus: true,
          department: { select: { name: true } },
        },
      },
      actions: { select: { id: true, status: true } },
      approvals: { select: { id: true, requiredRole: true, status: true } },
    },
    orderBy: { startedAt: "desc" },
  });
}

export async function getWorkflowDetail(auth: AuthContext, workflowId: string) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  if (auth.role === "EMPLOYEE" && workflow.employeeId !== auth.employeeId) {
    throw new AppError(403, "FORBIDDEN", "Cannot access another employee's workflow");
  }
  if (
    auth.role === "MANAGER" &&
    workflow.employeeId !== auth.employeeId &&
    workflow.employee.managerId !== auth.employeeId
  ) {
    throw new AppError(403, "FORBIDDEN", "Managers can only view workflows for direct reports");
  }
  return workflow;
}

export async function initiateOffboarding(
  auth: AuthContext,
  employeeId: string,
  input: {
    exitDate: Date;
    exitReason: string;
    transferRecipientId?: string;
    additionalInstructions?: string;
  }
) {
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: auth.organizationId },
    include: { manager: true },
  });
  if (!employee) {
    throw new AppError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");
  }

  // Resume existing non-terminal offboarding workflow if one exists, preventing duplicates
  const existing = await prisma.lifecycleWorkflow.findFirst({
    where: {
      organizationId: auth.organizationId,
      employeeId,
      workflowType: WorkflowType.OFFBOARDING,
      status: { notIn: [WorkflowStatus.COMPLETED, WorkflowStatus.CANCELLED] },
    },
  });

  if (existing) {
    const updated = await prisma.lifecycleWorkflow.update({
      where: { id: existing.id },
      data: {
        metadata: {
          ...((existing.metadata as Record<string, unknown> | null) ?? {}),
          exitReason: input.exitReason,
          transferRecipientId: input.transferRecipientId ?? employee.managerId,
          additionalInstructions: input.additionalInstructions ?? null,
        } as Prisma.InputJsonValue,
      },
    });
    await prisma.employee.update({
      where: { id: employee.id },
      data: { exitDate: input.exitDate, lifecycleStatus: LifecycleStatus.OFFBOARDING },
    });
    return loadOrgWorkflow(auth.organizationId, updated.id);
  }

  const created = await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employee.id },
      data: {
        exitDate: input.exitDate,
        lifecycleStatus: LifecycleStatus.OFFBOARDING,
      },
    });

    const wf = await tx.lifecycleWorkflow.create({
      data: {
        organizationId: auth.organizationId,
        employeeId: employee.id,
        workflowType: WorkflowType.OFFBOARDING,
        status: WorkflowStatus.DRAFT,
        initiatedById: auth.userId,
        metadata: {
          exitReason: input.exitReason,
          transferRecipientId: input.transferRecipientId ?? employee.managerId,
          additionalInstructions: input.additionalInstructions ?? null,
        } as Prisma.InputJsonValue,
      },
    });

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "OFFBOARDING_INITIATED",
        entityType: "LifecycleWorkflow",
        entityId: wf.id,
        metadata: {
          employeeId: employee.id,
          employeeCode: employee.employeeCode,
          exitReason: input.exitReason,
        },
      },
      tx
    );

    return wf;
  });

  return loadOrgWorkflow(auth.organizationId, created.id);
}

export async function scanWorkflowFootprint(auth: AuthContext, workflowId: string) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  const scan = await scanEmployeeDigitalFootprint(auth, workflow.employeeId);

  await prisma.lifecycleWorkflow.update({
    where: { id: workflow.id },
    data: {
      status:
        workflow.status === WorkflowStatus.DRAFT ? WorkflowStatus.SCANNING : workflow.status,
      metadata: {
        ...((workflow.metadata as Record<string, unknown> | null) ?? {}),
        lastScanAt: scan.scannedAt,
        lastScanResult: scan as unknown as Prisma.InputJsonValue,
      } as Prisma.InputJsonValue,
    },
  });

  return { workflow: await loadOrgWorkflow(auth.organizationId, workflow.id), scan };
}

export async function generateWorkflowPlan(auth: AuthContext, workflowId: string) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  const footprint = await getEmployeeDigitalFootprint(auth, workflow.employeeId);
  const meta = (workflow.metadata as Record<string, unknown> | null) ?? {};
  const scanResult = (meta.lastScanResult as Awaited<ReturnType<typeof scanEmployeeDigitalFootprint>> | undefined) ?? null;

  const analysis = await analyzeOffboardingBlastRadius({
    organizationId: auth.organizationId,
    role: auth.role,
    footprint,
    scanResult,
    transferRecipientEmail: workflow.employee.manager?.email,
    exitDate: workflow.employee.exitDate?.toISOString() ?? null,
    additionalNotes: typeof meta.additionalInstructions === "string" ? meta.additionalInstructions : undefined,
  });

  await prisma.$transaction(async (tx) => {
    // Invalidate existing approvals & replace draft actions
    await tx.approval.deleteMany({ where: { workflowId: workflow.id } });
    await tx.workflowAction.deleteMany({ where: { workflowId: workflow.id } });

    const tempIdToDbId = new Map<string, string>();
    let order = 1;
    for (const rec of analysis.recommendedActions) {
      const dbDeps = rec.dependencyIds
        .map((depId) => tempIdToDbId.get(depId))
        .filter((v): v is string => Boolean(v));

      const created = await tx.workflowAction.create({
        data: {
          workflowId: workflow.id,
          title: rec.title,
          description: rec.description,
          actionType: rec.isManualReview ? "MANUAL_REVIEW" : "MCP_TOOL",
          provider: rec.provider,
          toolName: rec.toolName,
          executionMode: rec.executionMode,
          inputPayload: rec.toolArguments as Prisma.InputJsonValue,
          sequenceOrder: order++,
          dependsOnActionIds: dbDeps,
          riskLevel: rec.riskLevel,
          status: rec.isManualReview ? ActionStatus.MANUAL_REVIEW : ActionStatus.PENDING,
          idempotencyKey: `wf-${workflow.id}-${rec.id}-${Date.now()}-${order}`,
        },
      });
      tempIdToDbId.set(rec.id, created.id);
    }

    await tx.lifecycleWorkflow.update({
      where: { id: workflow.id },
      data: {
        riskLevel: analysis.overallRiskLevel,
        riskScore: analysis.riskScore,
        aiSummary: analysis.executiveSummary,
        aiAnalysis: analysis as unknown as Prisma.InputJsonValue,
        status: WorkflowStatus.DRAFT,
      },
    });

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "OFFBOARDING_PLAN_GENERATED",
        entityType: "LifecycleWorkflow",
        entityId: workflow.id,
        metadata: {
          aiSource: analysis.source,
          riskScore: analysis.riskScore,
          actionCount: analysis.recommendedActions.length,
        },
      },
      tx
    );
  }, {
    // Rebuilding the ordered action list uses several dependent inserts. Keep those
    // inserts atomic while allowing realistic latency from the local database.
    maxWait: 10_000,
    timeout: 20_000,
  });

  return loadOrgWorkflow(auth.organizationId, workflow.id);
}

export async function updateWorkflowPlan(
  auth: AuthContext,
  workflowId: string,
  updates: Array<{ actionId: string; sequenceOrder?: number; inputPayload?: Record<string, unknown>; status?: "PENDING" | "SKIPPED" }>
) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);

  await prisma.$transaction(async (tx) => {
    for (const item of updates) {
      await tx.workflowAction.updateMany({
        where: { id: item.actionId, workflowId: workflow.id },
        data: {
          ...(item.sequenceOrder !== undefined ? { sequenceOrder: item.sequenceOrder } : {}),
          ...(item.inputPayload !== undefined
            ? { inputPayload: item.inputPayload as Prisma.InputJsonValue }
            : {}),
          ...(item.status !== undefined ? { status: item.status } : {}),
        },
      });
    }

    // Modifying a plan invalidates previous approvals
    const invalidated = await tx.approval.deleteMany({ where: { workflowId: workflow.id } });
    if (invalidated.count > 0) {
      await tx.lifecycleWorkflow.update({
        where: { id: workflow.id },
        data: { status: WorkflowStatus.DRAFT },
      });
    }

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "WORKFLOW_PLAN_MODIFIED",
        entityType: "LifecycleWorkflow",
        entityId: workflow.id,
        metadata: { invalidatedApprovals: invalidated.count },
      },
      tx
    );
  });

  return loadOrgWorkflow(auth.organizationId, workflow.id);
}

export async function submitWorkflowForApproval(auth: AuthContext, workflowId: string) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  if (workflow.actions.length === 0) {
    throw new AppError(400, "EMPTY_PLAN", "Generate or add at least one action before submitting");
  }

  const planHash = computeWorkflowPlanHash(workflow.actions);
  const managerUserId = workflow.employee.manager?.userId ?? null;

  await prisma.$transaction(async (tx) => {
    await tx.approval.deleteMany({ where: { workflowId: workflow.id } });

    await tx.approval.create({
      data: {
        workflowId: workflow.id,
        requestedById: auth.userId,
        approverId: managerUserId,
        requiredRole: "MANAGER",
        status: "PENDING",
        approvedPlanHash: planHash,
      },
    });

    await tx.approval.create({
      data: {
        workflowId: workflow.id,
        requestedById: auth.userId,
        requiredRole: "IT_ADMIN",
        status: "PENDING",
        approvedPlanHash: planHash,
      },
    });

    await tx.workflowAction.updateMany({
      where: { workflowId: workflow.id, status: ActionStatus.PENDING },
      data: { status: ActionStatus.AWAITING_APPROVAL },
    });

    await tx.lifecycleWorkflow.update({
      where: { id: workflow.id },
      data: { status: WorkflowStatus.AWAITING_APPROVAL },
    });

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "WORKFLOW_SUBMITTED_FOR_APPROVAL",
        entityType: "LifecycleWorkflow",
        entityId: workflow.id,
        metadata: { planHash },
      },
      tx
    );
  });

  await Promise.all([
    createNotification({
      organizationId: auth.organizationId,
      userId: managerUserId,
      targetRole: "MANAGER",
      title: "Manager approval requested",
      message: `${workflow.employee.fullName}'s ${workflow.workflowType.toLowerCase()} plan awaits your review.`,
      category: "APPROVAL",
      entityType: "LifecycleWorkflow",
      entityId: workflow.id,
    }),
    createNotification({
      organizationId: auth.organizationId,
      targetRole: "IT_ADMIN",
      title: "IT Admin approval requested",
      message: `${workflow.employee.fullName}'s ${workflow.workflowType.toLowerCase()} plan awaits technical review.`,
      category: "APPROVAL",
      entityType: "LifecycleWorkflow",
      entityId: workflow.id,
    }),
  ]);

  return loadOrgWorkflow(auth.organizationId, workflow.id);
}

async function recalculateWorkflowCompletion(organizationId: string, workflowId: string) {
  const wf = await loadOrgWorkflow(organizationId, workflowId);
  const actions = wf.actions;
  const allResolved = actions.every(
    (a) => a.status === ActionStatus.VERIFIED || a.status === ActionStatus.SKIPPED
  );
  const hasFailuresOrManual = actions.some(
    (a) => a.status === ActionStatus.FAILED || a.status === ActionStatus.MANUAL_REVIEW
  );

  let nextStatus: WorkflowStatus = wf.status;
  if (allResolved && actions.length > 0) {
    nextStatus = WorkflowStatus.COMPLETED;
  } else if (hasFailuresOrManual) {
    nextStatus = WorkflowStatus.BLOCKED;
  }

  await prisma.lifecycleWorkflow.update({
    where: { id: wf.id },
    data: {
      status: nextStatus,
      ...(nextStatus === WorkflowStatus.COMPLETED ? { completedAt: new Date() } : {}),
    },
  });

  if (nextStatus === WorkflowStatus.COMPLETED && wf.workflowType === WorkflowType.OFFBOARDING) {
    await prisma.employee.update({
      where: { id: wf.employeeId },
      data: { lifecycleStatus: LifecycleStatus.OFFBOARDED },
    });
  }

  return loadOrgWorkflow(organizationId, wf.id);
}

export async function executeWorkflow(auth: AuthContext, workflowId: string) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  const approvedApprovals = workflow.approvals.filter((a) => a.status === "APPROVED");
  if (
    workflow.approvals.length === 0 ||
    approvedApprovals.length < workflow.approvals.length
  ) {
    throw new AppError(
      403,
      "APPROVAL_REQUIRED",
      "All required Manager and IT Admin approvals must be completed before execution"
    );
  }

  await prisma.lifecycleWorkflow.update({
    where: { id: workflow.id },
    data: { status: WorkflowStatus.EXECUTING },
  });

  const completedIds = new Set(
    workflow.actions
      .filter((a) => a.status === ActionStatus.VERIFIED || a.status === ActionStatus.SKIPPED)
      .map((a) => a.id)
  );

  const results = [];
  for (const action of workflow.actions) {
    if (
      action.status !== ActionStatus.APPROVED &&
      action.status !== ActionStatus.FAILED
    ) {
      continue;
    }

    const depsSatisfied = action.dependsOnActionIds.every((depId) => completedIds.has(depId));
    if (!depsSatisfied) {
      await prisma.workflowAction.update({
        where: { id: action.id },
        data: {
          status: ActionStatus.FAILED,
          errorMessage: "Blocked by incomplete prerequisite dependency action.",
        },
      });
      continue;
    }

    const res = await executeApprovedWorkflowAction(auth, action.id);
    results.push(res);
    if (res.finalStatus === "VERIFIED") {
      completedIds.add(action.id);
    }
  }

  return {
    workflow: await recalculateWorkflowCompletion(auth.organizationId, workflow.id),
    results,
  };
}

export async function retryWorkflowAction(
  auth: AuthContext,
  workflowId: string,
  actionId: string
) {
  await loadOrgWorkflow(auth.organizationId, workflowId);
  const result = await executeApprovedWorkflowAction(auth, actionId);
  return {
    workflow: await recalculateWorkflowCompletion(auth.organizationId, workflowId),
    result,
  };
}

export async function verifyWorkflowAction(
  auth: AuthContext,
  workflowId: string,
  actionId: string
) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  const action = workflow.actions.find((a) => a.id === actionId);
  if (!action || !action.toolName) {
    throw new AppError(404, "ACTION_NOT_FOUND", "Executable workflow action not found");
  }

  const verification = await verifyToolExecution({
    toolName: action.toolName,
    args: (action.inputPayload as Record<string, unknown> | null) ?? {},
    executionResult: (action.executionResult as unknown as Parameters<typeof verifyToolExecution>[0]["executionResult"]) ?? {
      success: true,
      provider: action.provider ?? "GOOGLE_WORKSPACE",
      toolName: action.toolName,
      executionMode: action.executionMode,
      status: "SUCCESSFUL",
      message: "Manual verification recheck",
      data: {},
      executedAt: new Date().toISOString(),
    },
  });

  await prisma.workflowAction.update({
    where: { id: action.id },
    data: {
      status: verification.verified ? ActionStatus.VERIFIED : ActionStatus.FAILED,
      verificationEvidence: verification as unknown as Prisma.InputJsonValue,
      verifiedAt: verification.verified ? new Date(verification.checkedAt) : null,
    },
  });

  return {
    workflow: await recalculateWorkflowCompletion(auth.organizationId, workflow.id),
    verification,
  };
}

export async function manualCompleteWorkflowAction(
  auth: AuthContext,
  workflowId: string,
  actionId: string,
  evidenceNotes: string
) {
  const workflow = await loadOrgWorkflow(auth.organizationId, workflowId);
  const action = workflow.actions.find((a) => a.id === actionId);
  if (!action) {
    throw new AppError(404, "ACTION_NOT_FOUND", "Workflow action not found");
  }

  const now = new Date();
  await prisma.workflowAction.update({
    where: { id: action.id },
    data: {
      status: ActionStatus.VERIFIED,
      manualCompletionEvidence: {
        completedByUserId: auth.userId,
        completedByName: auth.fullName,
        notes: evidenceNotes,
        completedAt: now.toISOString(),
      } as Prisma.InputJsonValue,
      verifiedAt: now,
    },
  });

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "WORKFLOW_ACTION_MANUAL_COMPLETION",
    entityType: "WorkflowAction",
    entityId: action.id,
    executionMode: action.executionMode,
    metadata: { notes: evidenceNotes },
  });

  return recalculateWorkflowCompletion(auth.organizationId, workflow.id);
}

export async function generateOffboardingReport(auth: AuthContext, workflowId: string) {
  const workflow = await getWorkflowDetail(auth, workflowId);
  const footprint = await getEmployeeDigitalFootprint(auth, workflow.employeeId);

  const reportPayload = {
    reportVersion: "1.0",
    generatedAt: new Date().toISOString(),
    generatedBy: { id: auth.userId, fullName: auth.fullName, role: auth.role },
    isPartialReport: workflow.status !== WorkflowStatus.COMPLETED,
    employee: {
      id: workflow.employee.id,
      employeeCode: workflow.employee.employeeCode,
      fullName: workflow.employee.fullName,
      email: workflow.employee.email,
      designation: workflow.employee.designation,
      department: workflow.employee.department.name,
      exitDate: workflow.employee.exitDate?.toISOString() ?? null,
      lifecycleStatus: workflow.employee.lifecycleStatus,
    },
    workflowSummary: {
      id: workflow.id,
      status: workflow.status,
      riskLevel: workflow.riskLevel,
      riskScore: workflow.riskScore,
      aiSummary: workflow.aiSummary,
      startedAt: workflow.startedAt.toISOString(),
      completedAt: workflow.completedAt?.toISOString() ?? null,
    },
    approvals: workflow.approvals.map((ap) => ({
      requiredRole: ap.requiredRole,
      status: ap.status,
      approver: ap.approver ? `${ap.approver.fullName} (${ap.approver.email})` : null,
      comments: ap.comments,
      decidedAt: ap.decidedAt?.toISOString() ?? null,
      approvedPlanHash: ap.approvedPlanHash,
    })),
    actions: workflow.actions.map((a) => ({
      sequenceOrder: a.sequenceOrder,
      title: a.title,
      provider: a.provider,
      executionMode: a.executionMode,
      status: a.status,
      executedAt: a.executedAt?.toISOString() ?? null,
      verifiedAt: a.verifiedAt?.toISOString() ?? null,
      verificationEvidence: a.verificationEvidence,
      manualCompletionEvidence: a.manualCompletionEvidence,
      errorMessage: a.errorMessage,
    })),
    hardwareStatus: footprint.hardwareAssets,
    licenseStatus: footprint.softwareLicenses,
    unresolvedRisks: workflow.actions
      .filter((a) => a.status !== ActionStatus.VERIFIED && a.status !== ActionStatus.SKIPPED)
      .map((a) => ({ actionId: a.id, title: a.title, status: a.status, error: a.errorMessage })),
  };

  const sha256Hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(reportPayload))
    .digest("hex");

  return {
    ...reportPayload,
    reportHashSha256: sha256Hash,
    hashNote:
      "SHA-256 digest computed over this JSON report payload at generation time for integrity checking.",
  };
}

export async function initiateOnboarding(
  auth: AuthContext,
  input: {
    employeeCode: string;
    fullName: string;
    email: string;
    designation: string;
    departmentId: string;
    managerId?: string | null;
    buddyId?: string | null;
    joiningDate: Date;
  }
) {
  const dept = await prisma.department.findFirst({
    where: { id: input.departmentId, organizationId: auth.organizationId },
  });
  if (!dept) {
    throw new AppError(400, "INVALID_DEPARTMENT", "Department does not belong to organization");
  }

  const aiRec = await recommendOnboardingBundle({
    organizationId: auth.organizationId,
    role: auth.role,
    fullName: input.fullName,
    designation: input.designation,
    departmentName: dept.name,
  });

  const wf = await prisma.$transaction(async (tx) => {
    const emp = await tx.employee.create({
      data: {
        organizationId: auth.organizationId,
        employeeCode: input.employeeCode,
        fullName: input.fullName,
        email: input.email.toLowerCase(),
        designation: input.designation,
        departmentId: dept.id,
        managerId: input.managerId ?? null,
        buddyId: input.buddyId ?? null,
        joiningDate: input.joiningDate,
        lifecycleStatus: LifecycleStatus.ONBOARDING,
      },
    });

    const workflow = await tx.lifecycleWorkflow.create({
      data: {
        organizationId: auth.organizationId,
        employeeId: emp.id,
        workflowType: WorkflowType.ONBOARDING,
        status: WorkflowStatus.DRAFT,
        initiatedById: auth.userId,
        riskLevel: "LOW",
        aiSummary: aiRec.summary,
        aiAnalysis: aiRec as unknown as Prisma.InputJsonValue,
      },
    });

    let seq = 1;
    for (const app of aiRec.applications) {
      await tx.workflowAction.create({
        data: {
          workflowId: workflow.id,
          title: `Provision ${app.applicationName} (${app.permissionLevel})`,
          description: app.reason,
          actionType: "PROVISION_ACCESS",
          executionMode: "SANDBOX",
          inputPayload: app as unknown as Prisma.InputJsonValue,
          sequenceOrder: seq++,
          riskLevel: "LOW",
          status: ActionStatus.PENDING,
          idempotencyKey: `onb-${workflow.id}-${seq}-${Date.now()}`,
        },
      });
    }

    for (const [milestone, tasks] of Object.entries(aiRec.milestones)) {
      for (const title of tasks) {
        await tx.onboardingTask.create({
          data: {
            organizationId: auth.organizationId,
            employeeId: emp.id,
            workflowId: workflow.id,
            title,
            milestone,
            category: milestone === "DAY_1" ? "ACCESS" : "MILESTONE",
          },
        });
      }
    }

    await recordAuditLog(
      {
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorType: "USER",
        action: "ONBOARDING_INITIATED",
        entityType: "LifecycleWorkflow",
        entityId: workflow.id,
        metadata: { employeeCode: emp.employeeCode, fullName: emp.fullName },
      },
      tx
    );

    return workflow;
  });

  return loadOrgWorkflow(auth.organizationId, wf.id);
}

export async function toggleOnboardingTask(
  auth: AuthContext,
  taskId: string,
  isCompleted: boolean
) {
  const task = await prisma.onboardingTask.findFirst({
    where: { id: taskId, organizationId: auth.organizationId },
  });
  if (!task) {
    throw new AppError(404, "TASK_NOT_FOUND", "Onboarding task not found");
  }
  if (auth.role === "EMPLOYEE" && task.employeeId !== auth.employeeId) {
    throw new AppError(403, "FORBIDDEN", "Cannot modify another employee's onboarding task");
  }

  return prisma.onboardingTask.update({
    where: { id: task.id },
    data: {
      isCompleted,
      completedAt: isCompleted ? new Date() : null,
    },
  });
}

export async function initiateRoleTransition(
  auth: AuthContext,
  employeeId: string,
  input: { newDesignation: string; newDepartmentId: string }
) {
  const dept = await prisma.department.findFirst({
    where: { id: input.newDepartmentId, organizationId: auth.organizationId },
  });
  if (!dept) {
    throw new AppError(400, "INVALID_DEPARTMENT", "Target department not found");
  }

  const footprint = await getEmployeeDigitalFootprint(auth, employeeId);
  const plan = await planRoleTransition({
    organizationId: auth.organizationId,
    role: auth.role,
    footprint,
    newDesignation: input.newDesignation,
    newDepartmentName: dept.name,
  });

  const wf = await prisma.lifecycleWorkflow.create({
    data: {
      organizationId: auth.organizationId,
      employeeId,
      workflowType: WorkflowType.ROLE_CHANGE,
      status: WorkflowStatus.DRAFT,
      initiatedById: auth.userId,
      riskLevel: "MEDIUM",
      aiSummary: plan.summary,
      aiAnalysis: plan as unknown as Prisma.InputJsonValue,
      metadata: {
        newDesignation: input.newDesignation,
        newDepartmentId: dept.id,
        newDepartmentName: dept.name,
      } as Prisma.InputJsonValue,
    },
  });

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "ROLE_TRANSITION_INITIATED",
    entityType: "LifecycleWorkflow",
    entityId: wf.id,
    metadata: { employeeId, newDesignation: input.newDesignation, newDepartment: dept.name },
  });

  return loadOrgWorkflow(auth.organizationId, wf.id);
}
