import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { accessRequestsRouter } from "./modules/access-requests/access-requests.router.js";
import { approvalsRouter } from "./modules/approvals/approvals.router.js";
import { auditRouter } from "./modules/audit/audit.router.js";
import { authRouter } from "./modules/auth/auth.router.js";
import { copilotRouter } from "./modules/copilot/copilot.router.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.router.js";
import { departmentsRouter } from "./modules/departments/departments.router.js";
import { devRouter } from "./modules/dev/dev.router.js";
import { employeesRouter } from "./modules/employees/employees.router.js";
import { hardwareRouter } from "./modules/hardware/hardware.router.js";
import { healthRouter } from "./modules/health/health.router.js";
import { integrationsRouter, mcpRouter } from "./modules/integrations/integrations.router.js";
import { knowledgeRouter } from "./modules/knowledge/knowledge.router.js";
import { mappingsRouter } from "./modules/mappings/mappings.router.js";
import { notificationsRouter } from "./modules/notifications/notifications.router.js";
import { privacyRouter } from "./modules/privacy/privacy.router.js";
import { orgRouter } from "./modules/org/org.router.js";
import { riskRouter } from "./modules/risk/risk.router.js";
import { subscriptionsRouter } from "./modules/subscriptions/subscriptions.router.js";
import { workflowsRouter } from "./modules/workflows/workflows.router.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(requestLogger);

  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const aiLimiter = rateLimit({
    windowMs: 60_000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authLimiter, authRouter);
  app.use("/api/v1/departments", departmentsRouter);
  app.use("/api/v1/employees", employeesRouter);
  app.use("/api/v1/dashboard", dashboardRouter);
  app.use("/api/v1/integrations", integrationsRouter);
  app.use("/api/v1/mcp", mcpRouter);
  app.use("/api/v1/workflows", workflowsRouter);
  app.use("/api/v1/approvals", approvalsRouter);
  app.use("/api/v1/access-requests", accessRequestsRouter);
  app.use("/api/v1/risks", riskRouter);
  app.use("/api/v1/hardware", hardwareRouter);
  app.use("/api/v1/subscriptions", subscriptionsRouter);
  app.use("/api/v1/knowledge", knowledgeRouter);
  app.use("/api/v1/copilot", aiLimiter, copilotRouter);
  app.use("/api/v1/audit-logs", auditRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/mappings", mappingsRouter);
  app.use("/api/v1/org", orgRouter);
  app.use("/api/v1/privacy", privacyRouter);
  app.use("/api/v1/dev", devRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
