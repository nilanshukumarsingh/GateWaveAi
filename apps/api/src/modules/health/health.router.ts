import type { HealthStatus } from "@gateweave/shared";
import { Router } from "express";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  let database: HealthStatus["database"] = "not_configured";

  if (env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = "connected";
    } catch {
      database = "disconnected";
    }
  }

  const payload: HealthStatus = {
    service: "gateweave-api",
    status: database === "connected" ? "ok" : "degraded",
    backend: "up",
    database,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  };

  sendSuccess(res, payload, 200);
});
