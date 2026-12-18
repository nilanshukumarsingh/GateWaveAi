import {
  isGitHubConfigured,
  isGoogleConfigured,
} from "@gateweave/mcp-lifecycle-server";
import type { FootprintScanResultDto, IntegrationProvider } from "@gateweave/shared";
import { AccessStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { mcpClient } from "../../mcp/client.js";
import type { AuthContext } from "../../types/express.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { getEmployeeDigitalFootprint } from "./employees.service.js";

export async function scanEmployeeDigitalFootprint(
  auth: AuthContext,
  employeeId: string
): Promise<FootprintScanResultDto> {
  const footprint = await getEmployeeDigitalFootprint(auth, employeeId);
  const integrations = await prisma.integration.findMany({
    where: { organizationId: auth.organizationId },
  });

  const discoveredExternalResources: FootprintScanResultDto["discoveredExternalResources"] = [];
  const discrepancies: FootprintScanResultDto["discrepancies"] = [];
  const uncheckedProviders: FootprintScanResultDto["uncheckedProviders"] = [];

  // 1. Check GitHub if LIVE & configured; otherwise mark unchecked or compare sandbox
  const githubIntegration = integrations.find((i) => i.provider === "GITHUB");
  const githubGrants = footprint.applicationAccess.filter((g) => g.provider === "GITHUB");

  if (githubIntegration?.executionMode === "LIVE" && isGitHubConfigured()) {
    for (const grant of githubGrants) {
      if (!grant.externalAccountId || !grant.externalResourceId?.includes("/")) {
        uncheckedProviders.push({
          provider: "GITHUB",
          reason: `Grant '${grant.resourceName}' is missing explicit owner/repo or externalAccountId mapping.`,
        });
        continue;
      }
      const [owner, repository] = grant.externalResourceId.split("/");
      const check = await mcpClient.callTool("github_check_user_access", {
        owner,
        repository,
        username: grant.externalAccountId,
      });

      if (!check.success) {
        uncheckedProviders.push({
          provider: "GITHUB",
          reason: check.message,
        });
        continue;
      }

      const hasAccess = Boolean((check.data as { hasAccess?: boolean }).hasAccess);
      const permLevel = String((check.data as { permissionLevel?: string }).permissionLevel ?? "none");

      if (hasAccess) {
        discoveredExternalResources.push({
          provider: "GITHUB",
          executionMode: "LIVE",
          externalAccountId: grant.externalAccountId,
          resourceName: grant.externalResourceId,
          permissionLevel: permLevel,
          source: "LIVE_PROVIDER",
        });
      } else if (grant.accessStatus === AccessStatus.ACTIVE) {
        discrepancies.push({
          type: "MISSING_EXTERNAL_ACCESS",
          provider: "GITHUB",
          resourceName: grant.resourceName,
          details: "Recorded as ACTIVE in database, but user has no access on GitHub.",
        });
      }
    }
  } else {
    uncheckedProviders.push({
      provider: "GITHUB",
      reason:
        githubIntegration?.executionMode === "SANDBOX"
          ? "Integration is in SANDBOX mode; live GitHub API not queried."
          : "GITHUB_TOKEN not configured.",
    });
  }

  // 2. Check Google Drive if LIVE & configured
  const driveIntegration = integrations.find((i) => i.provider === "GOOGLE_DRIVE");
  if (driveIntegration?.executionMode === "LIVE" && isGoogleConfigured()) {
    const driveGrants = footprint.applicationAccess.filter((g) => g.provider === "GOOGLE_DRIVE");
    for (const grant of driveGrants) {
      if (!grant.externalResourceId) continue;
      const permsRes = await mcpClient.callTool("drive_list_permissions", {
        fileId: grant.externalResourceId,
      });
      if (!permsRes.success) {
        uncheckedProviders.push({ provider: "GOOGLE_DRIVE", reason: permsRes.message });
        continue;
      }
      const permissions =
        (permsRes.data as {
          permissions?: Array<{ emailAddress: string | null; role: string }>;
        }).permissions ?? [];
      const match = permissions.find(
        (p) => p.emailAddress?.toLowerCase() === footprint.employee.email.toLowerCase()
      );
      if (match) {
        discoveredExternalResources.push({
          provider: "GOOGLE_DRIVE",
          executionMode: "LIVE",
          externalAccountId: footprint.employee.email,
          resourceName: grant.resourceName,
          permissionLevel: match.role,
          source: "LIVE_PROVIDER",
        });
      } else if (grant.accessStatus === AccessStatus.ACTIVE) {
        discrepancies.push({
          type: "MISSING_EXTERNAL_ACCESS",
          provider: "GOOGLE_DRIVE",
          resourceName: grant.resourceName,
          details: "Recorded as ACTIVE in database, but email not found in Drive file permissions.",
        });
      }
    }
  } else {
    uncheckedProviders.push({
      provider: "GOOGLE_DRIVE",
      reason:
        driveIntegration?.executionMode === "SANDBOX"
          ? "Integration is in SANDBOX mode; live Google Drive API not queried."
          : "Google OAuth refresh token not configured.",
    });
  }

  // 3. Query stateful Sandbox state for simulated SaaS state
  const sandboxStateRes = await mcpClient.callTool("sandbox_get_state", {
    employeeEmail: footprint.employee.email,
  });
  if (sandboxStateRes.success) {
    const sData = sandboxStateRes.data as {
      workspaceUser?: { suspended: boolean; email: string } | null;
      slackMember?: { active: boolean; email: string } | null;
      licenses?: Array<{ application: string; status: string; employeeEmail: string }>;
    };

    if (sData.workspaceUser && !sData.workspaceUser.suspended) {
      discoveredExternalResources.push({
        provider: "GOOGLE_WORKSPACE" as IntegrationProvider,
        executionMode: "SANDBOX",
        externalAccountId: sData.workspaceUser.email,
        resourceName: "Google Workspace Account (Sandbox)",
        permissionLevel: "ACTIVE_USER",
        source: "SANDBOX_STATE",
      });
    }
    if (sData.slackMember && sData.slackMember.active) {
      discoveredExternalResources.push({
        provider: "SLACK",
        executionMode: "SANDBOX",
        externalAccountId: sData.slackMember.email,
        resourceName: "Slack Workspace (Sandbox)",
        permissionLevel: "MEMBER",
        source: "SANDBOX_STATE",
      });
    }
  }

  const activePermissions = footprint.applicationAccess
    .filter((g) => g.accessStatus === "ACTIVE")
    .map((g) => `${g.applicationName}:${g.resourceName} (${g.permissionLevel})`);

  const missingPermissions = discrepancies
    .filter((d) => d.type === "MISSING_EXTERNAL_ACCESS")
    .map((d) => `${d.provider}:${d.resourceName}`);

  const scannedAt = new Date().toISOString();

  await recordAuditLog({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    actorType: "USER",
    action: "FOOTPRINT_SCAN_EXECUTED",
    entityType: "Employee",
    entityId: employeeId,
    metadata: {
      discoveredCount: discoveredExternalResources.length,
      discrepancyCount: discrepancies.length,
      uncheckedProviders: uncheckedProviders.map((p) => p.provider),
    },
  });

  return {
    employeeId,
    scannedAt,
    recordedResources: footprint.applicationAccess,
    discoveredExternalResources,
    activePermissions,
    missingPermissions,
    discrepancies,
    hardwareAssets: footprint.hardwareAssets,
    licenseAssignments: footprint.softwareLicenses,
    uncheckedProviders,
  };
}
