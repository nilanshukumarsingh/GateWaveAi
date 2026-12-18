import type { ExecutionMode, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../config/prisma.js";

export interface RecordAuditLogInput {
  organizationId: string;
  actorId?: string | null;
  actorType?: "USER" | "SYSTEM" | "AI";
  action: string;
  entityType: string;
  entityId: string;
  executionMode?: ExecutionMode | null;
  metadata?: Record<string, unknown>;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "jwt",
  "token",
  "accesstoken",
  "refreshtoken",
  "apikey",
  "secret",
  "authorization",
  "cookie",
]);

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        clean[key] = "[REDACTED]";
      } else {
        clean[key] = sanitizeValue(val);
      }
    }
    return clean;
  }
  return value;
}

export async function recordAuditLog(
  input: RecordAuditLogInput,
  tx?: Prisma.TransactionClient | PrismaClient
): Promise<void> {
  const client = tx ?? prisma;
  const sanitizedMetadata = input.metadata
    ? (sanitizeValue(input.metadata) as Prisma.InputJsonValue)
    : undefined;

  await client.auditLog.create({
    data: {
      organizationId: input.organizationId,
      actorId: input.actorId ?? null,
      actorType: input.actorType ?? "USER",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      executionMode: input.executionMode ?? null,
      metadata: sanitizedMetadata,
    },
  });
}
