import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { authRouter } from "./modules/auth/auth.router.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.router.js";
import { departmentsRouter } from "./modules/departments/departments.router.js";
import { employeesRouter } from "./modules/employees/employees.router.js";
import { healthRouter } from "./modules/health/health.router.js";
import { integrationsRouter, mcpRouter } from "./modules/integrations/integrations.router.js";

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

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/departments", departmentsRouter);
  app.use("/api/v1/employees", employeesRouter);
  app.use("/api/v1/dashboard", dashboardRouter);
  app.use("/api/v1/integrations", integrationsRouter);
  app.use("/api/v1/mcp", mcpRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
