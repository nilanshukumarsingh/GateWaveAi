import {
  isDiscordConfigured,
  isGitHubConfigured,
  isGoogleConfigured,
} from "@gateweave/mcp-lifecycle-server";
import type { IntegrationDto, IntegrationProvider } from "@gateweave/shared";
import { ConnectionStatus, ExecutionMode, Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { mcpClient } from "../../mcp/client.js";
import { listToolsForProvider } from "../../mcp/registry.service.js";
import { AppError } from "../../middleware/errorHandler.js";
import type { AuthContext } from "../../types/express.js";
import { recordAuditLog } from "../audit/audit.service.js";

function getProviderCapabilities(provider: IntegrationProvider): string[] {
  return listToolsForProvider(provider).map((t) => t.name);
}

function mapIntegrationToDto(row: {
  id: string;
  provider: IntegrationProvider;
  displayName: string;
  connectionStatus: ConnectionStatus;
  executionMode: ExecutionMode;
  lastSyncedAt: Date | null;
  configurationMetadata: Prisma.JsonValue | null;
}): IntegrationDto {
  const meta = (row.configurationMetadata as Record<string, unknown> | null) ?? {};
  return {
    id: row.id,
    provider: row.provider,
    displayName: row.displayName,
    connectionStatus: row.connectionStatus,
    executionMode: row.executionMode,
    supportedCapabilities: getProviderCapabilities(row.provider),
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    lastError: typeof meta.lastError === "string" ? meta.lastError : null,
  };
}

export async function listOrganizationIntegrations(
  organizationId: string
): Promise<IntegrationDto[]> {
  const rows = await prisma.integration.findMany({
    where: { organizationId },
    orderBy: { provider: "asc" },
  });
  return rows.map(mapIntegrationToDto);
}

export async function updateIntegrationConfig(
  auth: AuthContext,
  integrationId: string,
  input: {
    displayName?: string;
    executionMode?: ExecutionMode;
    configurationMetadata?: Record<string, unknown>;
  }
): Promise<IntegrationDto> {
  const existing = await prisma.integration.findFirst({
    where: { id: integrationId, organizationId: auth.organizationId },
  });

  if (!existing) {
    throw new AppError(404, "INTEGRATION_NOT_FOUND", "Integration not found");
  }

  if (input.executionMode === ExecutionMode.LIVE) {
    const liveProviderConfigured =
      (existing.provider === "GITHUB" && isGitHubConfigured()) ||
      ((existing.provider === "GOOGLE_DRIVE" || existing.provider === "GOOGLE_DOCS") &&
        isGoogleConfigured()) ||
      (existing.provider === "DISCORD" && isDiscordConfigured());

    if (!liveProviderConfigured || existing.connectionStatus !== ConnectionStatus.CONNECTED) {
      throw new AppError(
        409,
        "LIVE_MODE_UNAVAILABLE",
        "Test and connect a supported provider before enabling live actions."
      );
    }
  }

  const mergedMeta = {
    ...((existing.configurationMetadata as Record<string, unknown> | null) ?? {}),
    ...(input.configurationMetadata ?? {}),
  };

  const updated = await prisma.integration.update({
    where: { id: existing.id },
    data: {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.executionMode !== undefined ? { executionMode: input.executionMode } : {}),
      ...(input.configurationMetadata !== undefined
        ? { configurationMetadata: mergedMeta as Prisma.InputJsonValue }
        : {}),
    },
  });

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "INTEGRATION_CONFIG_UPDATED",
    entityType: "Integration",
    entityId: existing.id,
    executionMode: updated.executionMode,
    metadata: {
      provider: updated.provider,
      updatedFields: Object.keys(input),
    },
  });

  return mapIntegrationToDto(updated);
}

export async function testIntegrationConnection(auth: AuthContext, integrationId: string) {
  const integration = await prisma.integration.findFirst({
    where: { id: integrationId, organizationId: auth.organizationId },
  });

  if (!integration) {
    throw new AppError(404, "INTEGRATION_NOT_FOUND", "Integration not found");
  }

  const existingMeta = (integration.configurationMetadata as Record<string, unknown> | null) ?? {};
  let newStatus: ConnectionStatus = ConnectionStatus.SANDBOX_ONLY;
  let newMode: ExecutionMode = integration.executionMode;
  let lastError: string | null = null;
  let testData: Record<string, unknown> = {};

  if (integration.provider === "GITHUB") {
    if (!isGitHubConfigured()) {
      newStatus = ConnectionStatus.NOT_CONFIGURED;
      lastError = "GITHUB_TOKEN is not configured on the server.";
    } else {
      const res = await mcpClient.callTool("github_test_connection", {});
      newStatus = res.success ? ConnectionStatus.CONNECTED : ConnectionStatus.ERROR;
      lastError = res.success ? null : res.message;
      testData = res.data;
    }
  } else if (integration.provider === "GOOGLE_DRIVE" || integration.provider === "GOOGLE_DOCS") {
    if (!isGoogleConfigured()) {
      newStatus = ConnectionStatus.NOT_CONFIGURED;
      lastError = "Google OAuth credentials or refresh token are not configured.";
    } else {
      const res = await mcpClient.callTool("drive_test_connection", {});
      newStatus = res.success ? ConnectionStatus.CONNECTED : ConnectionStatus.ERROR;
      lastError = res.success ? null : res.message;
      testData = res.data;
    }
  } else if (integration.provider === "DISCORD") {
    if (!isDiscordConfigured()) {
      newStatus = ConnectionStatus.NOT_CONFIGURED;
      lastError = "DISCORD_BOT_TOKEN or DISCORD_GUILD_ID is not configured.";
    } else {
      const res = await mcpClient.callTool("discord_test_connection", {});
      newStatus = res.success ? ConnectionStatus.CONNECTED : ConnectionStatus.ERROR;
      lastError = res.success ? null : res.message;
      testData = res.data;
    }
  } else {
    const res = await mcpClient.callTool("sandbox_get_state", {});
    newStatus = ConnectionStatus.SANDBOX_ONLY;
    newMode = ExecutionMode.SANDBOX;
    testData = { sandboxReady: res.success };
  }

  const updated = await prisma.integration.update({
    where: { id: integration.id },
    data: {
      connectionStatus: newStatus,
      executionMode: newMode,
      lastSyncedAt: new Date(),
      configurationMetadata: {
        ...existingMeta,
        lastError,
      } as Prisma.InputJsonValue,
    },
  });

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "INTEGRATION_CONNECTION_TESTED",
    entityType: "Integration",
    entityId: integration.id,
    executionMode: updated.executionMode,
    metadata: {
      provider: updated.provider,
      connectionStatus: updated.connectionStatus,
    },
  });

  return {
    integration: mapIntegrationToDto(updated),
    testResult: testData,
  };
}

export async function getIntegrationTools(organizationId: string, integrationId: string) {
  const integration = await prisma.integration.findFirst({
    where: { id: integrationId, organizationId },
    select: { id: true, provider: true, displayName: true },
  });

  if (!integration) {
    throw new AppError(404, "INTEGRATION_NOT_FOUND", "Integration not found");
  }

  return {
    integration,
    tools: listToolsForProvider(integration.provider),
  };
}

export async function disconnectIntegration(auth: AuthContext, integrationId: string) {
  const integration = await prisma.integration.findFirst({
    where: { id: integrationId, organizationId: auth.organizationId },
  });

  if (!integration) {
    throw new AppError(404, "INTEGRATION_NOT_FOUND", "Integration not found");
  }

  if (integration.provider === "GOOGLE_DRIVE" || integration.provider === "GOOGLE_DOCS") {
    process.env.GOOGLE_REFRESH_TOKEN = "";
  }

  const existingMeta = (integration.configurationMetadata as Record<string, unknown> | null) ?? {};
  const isLiveCapable =
    integration.provider === "GITHUB" ||
    integration.provider === "GOOGLE_DRIVE" ||
    integration.provider === "GOOGLE_DOCS" ||
    integration.provider === "DISCORD";

  const updated = await prisma.integration.update({
    where: { id: integration.id },
    data: {
      connectionStatus: isLiveCapable ? ConnectionStatus.NOT_CONFIGURED : ConnectionStatus.SANDBOX_ONLY,
      executionMode: ExecutionMode.SANDBOX,
      configurationMetadata: { ...existingMeta, lastError: null } as Prisma.InputJsonValue,
    },
  });

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "INTEGRATION_DISCONNECTED",
    entityType: "Integration",
    entityId: integration.id,
    executionMode: ExecutionMode.SANDBOX,
    metadata: { provider: integration.provider },
  });

  return mapIntegrationToDto(updated);
}
