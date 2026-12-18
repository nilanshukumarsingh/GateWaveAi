import { ApprovalStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { decideApproval, getApprovalById, listApprovals } from "./approvals.service.js";

export const approvalsRouter = Router();
approvalsRouter.use(authenticate, organizationScope);

const decisionSchema = z.object({
  comments: z.string().trim().max(500).optional(),
});

approvalsRouter.get("/", async (req, res, next) => {
  try {
    const statusParam =
      typeof req.query.status === "string"
        ? z.nativeEnum(ApprovalStatus).parse(req.query.status)
        : undefined;
    const approvals = await listApprovals(req.auth!, statusParam);
    sendSuccess(res, { approvals });
  } catch (error) {
    next(error);
  }
});

approvalsRouter.get("/:id", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const approval = await getApprovalById(req.auth!, id);
    sendSuccess(res, { approval });
  } catch (error) {
    next(error);
  }
});

approvalsRouter.post(
  "/:id/approve",
  authorizeRoles("ORG_ADMIN", "MANAGER", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const { comments } = decisionSchema.parse(req.body ?? {});
      const approval = await decideApproval(req.auth!, id, "APPROVED", comments);
      sendSuccess(res, { approval });
    } catch (error) {
      next(error);
    }
  }
);

approvalsRouter.post(
  "/:id/reject",
  authorizeRoles("ORG_ADMIN", "MANAGER", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const { comments } = decisionSchema.parse(req.body ?? {});
      const approval = await decideApproval(req.auth!, id, "REJECTED", comments);
      sendSuccess(res, { approval });
    } catch (error) {
      next(error);
    }
  }
);
