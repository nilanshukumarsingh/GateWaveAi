import { Router } from "express";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const devRouter = Router();

devRouter.post(
  "/reset-sandbox",
  authenticate,
  organizationScope,
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      if (env.NODE_ENV === "production") {
        throw new AppError(403, "FORBIDDEN_IN_PRODUCTION", "Sandbox reset is disabled in production");
      }

      const sandboxFile =
        process.env.GATEWEAVE_SANDBOX_STATE_FILE ||
        path.join(os.tmpdir(), "gateweave-sandbox-state.json");
      await fs.unlink(sandboxFile).catch(() => undefined);

      // Restore Rahul Mehta's demo state if needed without touching live external resources
      const rahul = await prisma.employee.findFirst({
        where: { organizationId: req.auth!.organizationId, email: "rahul.mehta@acme.test" },
      });
      if (rahul) {
        await prisma.employee.update({
          where: { id: rahul.id },
          data: { lifecycleStatus: "OFFBOARDING" },
        });
      }

      sendSuccess(res, {
        reset: true,
        message: "Fictional sandbox state restored. No live external resources were modified.",
      });
    } catch (error) {
      next(error);
    }
  }
);
