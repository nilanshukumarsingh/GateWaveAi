import type { McpToolExecutionResult, VerificationResult } from "@gateweave/shared";
import { mcpClient } from "./client.js";

export async function verifyToolExecution(params: {
  toolName: string;
  args: Record<string, unknown>;
  executionResult: McpToolExecutionResult;
}): Promise<VerificationResult> {
  const { toolName, args, executionResult } = params;
  const checkedAt = new Date().toISOString();

  // GitHub independent verification
  if (toolName === "github_remove_collaborator" || toolName === "github_add_collaborator") {
    const check = await mcpClient.callTool("github_check_user_access", {
      owner: args.owner,
      repository: args.repository,
      username: args.username,
    });
    const hasAccess = Boolean((check.data as { hasAccess?: boolean }).hasAccess);
    const expectedRemoved = toolName === "github_remove_collaborator";

    return {
      verified: check.success && (expectedRemoved ? !hasAccess : hasAccess),
      executionMode: executionResult.executionMode,
      expectedState: expectedRemoved ? "ACCESS_REMOVED" : "ACCESS_GRANTED",
      observedState: hasAccess ? "HAS_ACCESS" : "ACCESS_REMOVED",
      checkedAt,
      evidence: check.data,
      limitations: expectedRemoved
        ? ["Direct collaborator removal does not revoke organization-level or team-inherited access."]
        : ["Pending invitations are not verified active access until accepted by the user."],
    };
  }

  // Google Drive independent verification
  if (toolName === "drive_revoke_permission" || toolName === "drive_grant_permission") {
    const perms = await mcpClient.callTool("drive_list_permissions", {
      fileId: args.fileId,
    });
    const list = (perms.data as {
      permissions?: Array<{ permissionId: string; emailAddress: string | null }>;
    }).permissions ?? [];

    if (toolName === "drive_revoke_permission") {
      const stillPresent = list.some((p) => p.permissionId === args.permissionId);
      return {
        verified: perms.success && !stillPresent,
        executionMode: executionResult.executionMode,
        expectedState: "PERMISSION_REMOVED",
        observedState: stillPresent ? "PERMISSION_STILL_PRESENT" : "PERMISSION_REMOVED",
        checkedAt,
        evidence: { fileId: args.fileId, permissionId: args.permissionId },
        limitations: [
          "Verification checks direct file permissions only; inherited folder, group, or public link access may remain.",
        ],
      };
    }

    const granted = list.some((p) => p.emailAddress === args.emailAddress);
    return {
      verified: perms.success && granted,
      executionMode: executionResult.executionMode,
      expectedState: "PERMISSION_GRANTED",
      observedState: granted ? "PERMISSION_GRANTED" : "PERMISSION_NOT_FOUND",
      checkedAt,
      evidence: { fileId: args.fileId, emailAddress: args.emailAddress },
    };
  }

  // Google Docs independent verification
  if (toolName === "docs_create_document" || toolName === "docs_write_document") {
    const documentId =
      (args.documentId as string | undefined) ??
      (executionResult.data as { documentId?: string }).documentId;
    if (!documentId) {
      return {
        verified: false,
        executionMode: executionResult.executionMode,
        expectedState: "DOCUMENT_ACCESSIBLE",
        observedState: "DOCUMENT_ID_MISSING",
        checkedAt,
        evidence: {},
      };
    }
    const doc = await mcpClient.callTool("docs_get_document", { documentId });
    return {
      verified: doc.success,
      executionMode: executionResult.executionMode,
      expectedState: "DOCUMENT_ACCESSIBLE",
      observedState: doc.success ? "DOCUMENT_ACCESSIBLE" : "DOCUMENT_NOT_FOUND",
      checkedAt,
      evidence: doc.data,
    };
  }

  // Discord independent verification
  if (toolName === "discord_assign_role" || toolName === "discord_remove_role") {
    const member = await mcpClient.callTool("discord_get_member_roles", {
      userId: args.userId,
      guildId: args.guildId,
    });
    const roleIds = (member.data as { roleIds?: string[] }).roleIds ?? [];
    const hasRole = roleIds.includes(String(args.roleId));
    const expectPresent = toolName === "discord_assign_role";

    return {
      verified: member.success && (expectPresent ? hasRole : !hasRole),
      executionMode: executionResult.executionMode,
      expectedState: expectPresent ? "ROLE_ASSIGNED" : "ROLE_REMOVED",
      observedState: hasRole ? "ROLE_PRESENT" : "ROLE_ABSENT",
      checkedAt,
      evidence: member.data,
    };
  }

  // Sandbox independent verification (re-query persisted sandbox state)
  if (toolName.startsWith("sandbox_")) {
    const email = (args.email || args.employeeEmail) as string | undefined;
    const stateCheck = await mcpClient.callTool("sandbox_get_state", {
      ...(email ? { employeeEmail: email } : {}),
    });

    let verified = stateCheck.success;
    let expectedState = "SANDBOX_STATE_UPDATED";
    let observedState = "SANDBOX_STATE_VERIFIED";

    if (toolName === "sandbox_suspend_workspace_user" && email) {
      expectedState = "SANDBOX_USER_SUSPENDED";
      const wsUser = (stateCheck.data as { workspaceUser?: { suspended?: boolean } }).workspaceUser;
      verified = Boolean(wsUser?.suspended);
      observedState = verified ? "SANDBOX_USER_SUSPENDED" : "SANDBOX_USER_ACTIVE";
    } else if (toolName === "sandbox_reclaim_license" && email) {
      expectedState = "SANDBOX_LICENSE_RECLAIMED";
      const licenses =
        (stateCheck.data as { licenses?: Array<{ application: string; status: string }> })
          .licenses ?? [];
      verified = licenses.some((l) => l.application === args.application && l.status === "RECLAIMED");
      observedState = verified ? "SANDBOX_LICENSE_RECLAIMED" : "SANDBOX_LICENSE_ACTIVE";
    }

    return {
      verified,
      executionMode: "SANDBOX",
      expectedState,
      observedState,
      checkedAt,
      evidence: stateCheck.data,
      limitations: ["Simulated sandbox verification only; no external SaaS provider was contacted."],
    };
  }

  return {
    verified: false,
    executionMode: executionResult.executionMode,
    expectedState: "UNKNOWN",
    observedState: "VERIFICATION_NOT_IMPLEMENTED",
    checkedAt,
    evidence: {},
  };
}
