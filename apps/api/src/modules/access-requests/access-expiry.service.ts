import { AccessRequestStatus, AccessStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { recordAuditLog } from "../audit/audit.service.js";

const BATCH_SIZE = 100;

/** Expire temporary access requests and their matching local grants idempotently. */
export async function processExpiredTemporaryAccess(organizationId?: string, actorId?: string) {
  const processedAt = new Date();
  let expiredCount = 0;
  let expiredGrantCount = 0;

  while (true) {
    const expiredRequests = await prisma.accessRequest.findMany({
      where: {
        status: { in: [AccessRequestStatus.PENDING, AccessRequestStatus.APPROVED, AccessRequestStatus.PROVISIONED] },
        expiresAt: { lte: processedAt },
        ...(organizationId ? { employee: { organizationId } } : {}),
      },
      select: {
        id: true,
        status: true,
        employeeId: true,
        applicationId: true,
        resourceName: true,
        requestedPermission: true,
        expiresAt: true,
        employee: { select: { organizationId: true } },
      },
      orderBy: { expiresAt: "asc" },
      take: BATCH_SIZE,
    });

    if (expiredRequests.length === 0) break;

    const results = await Promise.all(
      expiredRequests.map((request) =>
        prisma.$transaction(async (tx) => {
          // The conditional status change is the claim. If another API instance or
          // admin already processed this request, this transaction becomes a no-op.
          const claimed = await tx.accessRequest.updateMany({
            where: {
              id: request.id,
              status: { in: [AccessRequestStatus.PENDING, AccessRequestStatus.APPROVED, AccessRequestStatus.PROVISIONED] },
              expiresAt: { lte: processedAt },
            },
            data: { status: AccessRequestStatus.EXPIRED },
          });
          if (claimed.count === 0) return null;

          const grants = request.status === AccessRequestStatus.PROVISIONED
            ? await tx.employeeAccess.updateMany({
                where: {
                  employeeId: request.employeeId,
                  applicationId: request.applicationId,
                  resourceName: request.resourceName,
                  permissionLevel: request.requestedPermission,
                  status: AccessStatus.ACTIVE,
                  expiresAt: { lte: processedAt },
                },
                data: { status: AccessStatus.EXPIRED, revokedAt: processedAt },
              })
            : { count: 0 };

          await recordAuditLog(
            {
              organizationId: request.employee.organizationId,
              actorType: actorId ? "USER" : "SYSTEM",
              actorId,
              action: request.status === AccessRequestStatus.PROVISIONED
                ? "TEMP_ACCESS_EXPIRED"
                : "TEMP_ACCESS_REQUEST_EXPIRED",
              entityType: "AccessRequest",
              entityId: request.id,
              executionMode: request.status === AccessRequestStatus.PROVISIONED ? "SANDBOX" : null,
              metadata: {
                expiredAt: request.expiresAt,
                localGrantCount: grants.count,
                providerRevocation: "NOT_ATTEMPTED_SANDBOX_MODE",
                trigger: actorId ? "ADMIN_CHECK" : "SCHEDULED_EXPIRY",
              },
            },
            tx
          );

          return grants.count;
        })
      )
    );

    for (const result of results) {
      if (result !== null) {
        expiredCount += 1;
        expiredGrantCount += result;
      }
    }

    if (expiredRequests.length < BATCH_SIZE) break;
  }

  return { processedAt: processedAt.toISOString(), expiredCount, expiredGrantCount };
}

let timer: ReturnType<typeof setInterval> | undefined;
let running = false;

/** Run once at startup and every minute; DB claims keep multi-instance runs safe. */
export function startTemporaryAccessExpiryScheduler() {
  if (timer) return () => undefined;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      const result = await processExpiredTemporaryAccess();
      if (result.expiredCount > 0) {
        console.info(
          `[access-expiry] marked ${result.expiredCount} requests and ${result.expiredGrantCount} sandbox grants expired`
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[access-expiry] scheduled check failed: ${message}`);
    } finally {
      running = false;
    }
  };

  void run();
  timer = setInterval(() => void run(), 60_000);
  timer.unref();

  return () => {
    if (timer) clearInterval(timer);
    timer = undefined;
  };
}
