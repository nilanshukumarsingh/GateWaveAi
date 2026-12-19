import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { mcpClient } from "./mcp/client.js";
import { startTemporaryAccessExpiryScheduler } from "./modules/access-requests/access-expiry.service.js";

const app = createApp();
let stopAccessExpiryScheduler: (() => void) | undefined;

const server = app.listen(env.PORT, () => {
  console.log(`GateWeave AI API listening on http://localhost:${env.PORT}`);
  if (!env.DATABASE_URL) {
    console.warn("DATABASE_URL is not set. Health check will report database as 'not_configured'.");
  } else {
    stopAccessExpiryScheduler = startTemporaryAccessExpiryScheduler();
  }
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  stopAccessExpiryScheduler?.();
  server.close(async () => {
    await mcpClient.close().catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
