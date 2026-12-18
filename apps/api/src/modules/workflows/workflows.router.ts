import { WorkflowStatus, WorkflowType } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  executeWorkflow,
  generateOffboardingReport,
  generateWorkflowPlan,
  getWorkflowDetail,
  initiateOffboarding,
  initiateOnboarding,
  initiateRoleTransition,
  listWorkflows,
  manualCompleteWorkflowAction,
  retryWorkflowAction,
  scanWorkflowFootprint,
  submitWorkflowForApproval,
  toggleOnboardingTask,
  updateWorkflowPlan,
  verifyWorkflowAction,
} from "./workflows.service.js";

export const workflowsRouter = Router();
workflowsRouter.use(authenticate, organizationScope);

const uuidSchema = z.object({ id: z.string().uuid() });

workflowsRouter.get("/", async (req, res, next) => {
  try {
    const workflowType =
      typeof req.query.workflowType === "string"
        ? z.nativeEnum(WorkflowType).parse(req.query.workflowType)
        : undefined;
    const status =
      typeof req.query.status === "string"
        ? z.nativeEnum(WorkflowStatus).parse(req.query.status)
        : undefined;
    const workflows = await listWorkflows(req.auth!, { workflowType, status });
    sendSuccess(res, { workflows });
  } catch (error) {
    next(error);
  }
});

workflowsRouter.post(
  "/onboard",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          employeeCode: z.string().trim().min(2).max(32),
          fullName: z.string().trim().min(2).max(120),
          email: z.string().trim().email(),
          designation: z.string().trim().min(2).max(120),
          departmentId: z.string().uuid(),
          managerId: z.string().uuid().nullable().optional(),
          buddyId: z.string().uuid().nullable().optional(),
          joiningDate: z.coerce.date(),
        })
        .parse(req.body);
      const workflow = await initiateOnboarding(req.auth!, body);
      sendSuccess(res, { workflow }, 201);
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.patch("/onboarding-tasks/:taskId", async (req, res, next) => {
  try {
    const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);
    const { isCompleted } = z.object({ isCompleted: z.boolean() }).parse(req.body);
    const task = await toggleOnboardingTask(req.auth!, taskId, isCompleted);
    sendSuccess(res, { task });
  } catch (error) {
    next(error);
  }
});

workflowsRouter.get("/:id", async (req, res, next) => {
  try {
    const { id } = uuidSchema.parse(req.params);
    const workflow = await getWorkflowDetail(req.auth!, id);
    sendSuccess(res, { workflow });
  } catch (error) {
    next(error);
  }
});

workflowsRouter.post(
  "/:id/scan",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = uuidSchema.parse(req.params);
      const result = await scanWorkflowFootprint(req.auth!, id);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.post(
  "/:id/generate-plan",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = uuidSchema.parse(req.params);
      const workflow = await generateWorkflowPlan(req.auth!, id);
      sendSuccess(res, { workflow });
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.patch(
  "/:id/plan",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = uuidSchema.parse(req.params);
      const { updates } = z
        .object({
          updates: z.array(
            z.object({
              actionId: z.string().uuid(),
              sequenceOrder: z.number().int().min(1).optional(),
              inputPayload: z.record(z.unknown()).optional(),
              status: z.enum(["PENDING", "SKIPPED"]).optional(),
            })
          ),
        })
        .parse(req.body);
      const workflow = await updateWorkflowPlan(req.auth!, id, updates);
      sendSuccess(res, { workflow });
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.post(
  "/:id/submit-for-approval",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = uuidSchema.parse(req.params);
      const workflow = await submitWorkflowForApproval(req.auth!, id);
      sendSuccess(res, { workflow });
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.post(
  "/:id/execute",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = uuidSchema.parse(req.params);
      const result = await executeWorkflow(req.auth!, id);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.post(
  "/:id/actions/:actionId/retry",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id, actionId } = z
        .object({ id: z.string().uuid(), actionId: z.string().uuid() })
        .parse(req.params);
      const result = await retryWorkflowAction(req.auth!, id, actionId);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.post(
  "/:id/actions/:actionId/verify",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id, actionId } = z
        .object({ id: z.string().uuid(), actionId: z.string().uuid() })
        .parse(req.params);
      const result = await verifyWorkflowAction(req.auth!, id, actionId);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.post(
  "/:id/actions/:actionId/manual-completion",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const { id, actionId } = z
        .object({ id: z.string().uuid(), actionId: z.string().uuid() })
        .parse(req.params);
      const { evidenceNotes } = z
        .object({ evidenceNotes: z.string().trim().min(3).max(500) })
        .parse(req.body);
      const workflow = await manualCompleteWorkflowAction(req.auth!, id, actionId, evidenceNotes);
      sendSuccess(res, { workflow });
    } catch (error) {
      next(error);
    }
  }
);

workflowsRouter.get("/:id/report", async (req, res, next) => {
  try {
    const { id } = uuidSchema.parse(req.params);
    const report = await generateOffboardingReport(req.auth!, id);
    sendSuccess(res, { report });
  } catch (error) {
    next(error);
  }
});

// Export helper handlers for employee-scoped workflow initiation
export { initiateOffboarding, initiateRoleTransition };
