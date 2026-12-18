import { z } from "zod";
import { readSandboxState, writeSandboxState } from "../providers/sandbox.js";
import type { RegisteredMcpTool } from "../types.js";
import { buildToolResult } from "../utils/responses.js";

export const sandboxTools: RegisteredMcpTool<any>[] = [
  {
    name: "sandbox_get_state",
    description: "Read current stateful sandbox simulation data (never contacts external services).",
    provider: "GOOGLE_WORKSPACE",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["SANDBOX"],
    inputShape: {
      employeeEmail: z.string().trim().email().optional(),
    },
    handler: async ({ employeeEmail }) => {
      const state = await readSandboxState();
      return buildToolResult({
        success: true,
        provider: "GOOGLE_WORKSPACE",
        toolName: "sandbox_get_state",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: "Sandbox state retrieved",
        data: (employeeEmail
          ? {
              workspaceUser: state.workspaceUsers[employeeEmail] ?? null,
              slackMember: state.slackMembers[employeeEmail] ?? null,
              licenses: Object.values(state.licenses).filter(
                (l) => l.employeeEmail === employeeEmail
              ),
              jiraTasks: Object.values(state.jiraTasks).filter(
                (t) => t.assignee === employeeEmail
              ),
            }
          : state) as unknown as Record<string, unknown>,
      });
    },
  },
  {
    name: "sandbox_suspend_workspace_user",
    description: "Simulate suspending a Google Workspace user in stateful sandbox storage.",
    provider: "GOOGLE_WORKSPACE",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "CRITICAL",
    supportedModes: ["SANDBOX"],
    inputShape: {
      email: z.string().trim().email(),
      simulateFailure: z.boolean().optional(),
    },
    handler: async ({ email, simulateFailure }) => {
      if (simulateFailure) {
        return buildToolResult({
          success: false,
          provider: "GOOGLE_WORKSPACE",
          toolName: "sandbox_suspend_workspace_user",
          executionMode: "SANDBOX",
          status: "FAILED",
          message: "Simulated failure triggered for sandbox_suspend_workspace_user",
          data: { email },
          errorCode: "SIMULATED_FAILURE",
        });
      }

      const state = await readSandboxState();
      const now = new Date().toISOString();
      const existing = state.workspaceUsers[email] ?? {
        email,
        suspended: false,
        oauthGrants: [],
        updatedAt: now,
      };
      state.workspaceUsers[email] = { ...existing, suspended: true, updatedAt: now };
      await writeSandboxState(state);

      return buildToolResult({
        success: true,
        provider: "GOOGLE_WORKSPACE",
        toolName: "sandbox_suspend_workspace_user",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: `Sandbox user ${email} marked suspended`,
        data: state.workspaceUsers[email],
      });
    },
  },
  {
    name: "sandbox_revoke_oauth_grant",
    description: "Simulate revoking an OAuth grant in Google Workspace sandbox storage.",
    provider: "GOOGLE_WORKSPACE",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "HIGH",
    supportedModes: ["SANDBOX"],
    inputShape: {
      email: z.string().trim().email(),
      grantId: z.string().trim().min(1),
    },
    handler: async ({ email, grantId }) => {
      const state = await readSandboxState();
      const now = new Date().toISOString();
      const existing = state.workspaceUsers[email] ?? {
        email,
        suspended: false,
        oauthGrants: [],
        updatedAt: now,
      };
      state.workspaceUsers[email] = {
        ...existing,
        oauthGrants: existing.oauthGrants.filter((g) => g !== grantId),
        updatedAt: now,
      };
      await writeSandboxState(state);

      return buildToolResult({
        success: true,
        provider: "GOOGLE_WORKSPACE",
        toolName: "sandbox_revoke_oauth_grant",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: `Sandbox OAuth grant ${grantId} removed for ${email}`,
        data: state.workspaceUsers[email],
      });
    },
  },
  {
    name: "sandbox_deactivate_slack_member",
    description: "Simulate deactivating a Slack member in stateful sandbox storage.",
    provider: "SLACK",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "MEDIUM",
    supportedModes: ["SANDBOX"],
    inputShape: {
      email: z.string().trim().email(),
    },
    handler: async ({ email }) => {
      const state = await readSandboxState();
      const now = new Date().toISOString();
      state.slackMembers[email] = {
        email,
        active: false,
        licenseReclaimed: true,
        updatedAt: now,
      };
      await writeSandboxState(state);

      return buildToolResult({
        success: true,
        provider: "SLACK",
        toolName: "sandbox_deactivate_slack_member",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: `Sandbox Slack member ${email} deactivated`,
        data: state.slackMembers[email],
      });
    },
  },
  {
    name: "sandbox_transfer_document_ownership",
    description: "Simulate transferring document ownership in sandbox storage.",
    provider: "GOOGLE_DRIVE",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "HIGH",
    supportedModes: ["SANDBOX"],
    inputShape: {
      fileId: z.string().trim().min(1),
      newOwnerEmail: z.string().trim().email(),
    },
    handler: async ({ fileId, newOwnerEmail }) => {
      const state = await readSandboxState();
      const now = new Date().toISOString();
      state.driveOwnership[fileId] = {
        fileId,
        ownerEmail: newOwnerEmail,
        updatedAt: now,
      };
      await writeSandboxState(state);

      return buildToolResult({
        success: true,
        provider: "GOOGLE_DRIVE",
        toolName: "sandbox_transfer_document_ownership",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: `Sandbox document ${fileId} ownership transferred to ${newOwnerEmail}`,
        data: state.driveOwnership[fileId],
      });
    },
  },
  {
    name: "sandbox_reassign_jira_task",
    description: "Simulate reassigning a Jira issue in stateful sandbox storage.",
    provider: "JIRA",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "LOW",
    supportedModes: ["SANDBOX"],
    inputShape: {
      issueKey: z.string().trim().min(1),
      newAssigneeEmail: z.string().trim().email(),
    },
    handler: async ({ issueKey, newAssigneeEmail }) => {
      const state = await readSandboxState();
      const now = new Date().toISOString();
      state.jiraTasks[issueKey] = {
        issueKey,
        assignee: newAssigneeEmail,
        updatedAt: now,
      };
      await writeSandboxState(state);

      return buildToolResult({
        success: true,
        provider: "JIRA",
        toolName: "sandbox_reassign_jira_task",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: `Sandbox Jira task ${issueKey} reassigned to ${newAssigneeEmail}`,
        data: state.jiraTasks[issueKey],
      });
    },
  },
  {
    name: "sandbox_reclaim_license",
    description: "Simulate reclaiming a SaaS license seat (Slack, Figma, Notion, etc.) in sandbox storage.",
    provider: "SLACK",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "LOW",
    supportedModes: ["SANDBOX"],
    inputShape: {
      employeeEmail: z.string().trim().email(),
      application: z.string().trim().min(1),
    },
    handler: async ({ employeeEmail, application }) => {
      const state = await readSandboxState();
      const now = new Date().toISOString();
      const key = `${employeeEmail}::${application}`;
      state.licenses[key] = {
        employeeEmail,
        application,
        status: "RECLAIMED",
        updatedAt: now,
      };
      await writeSandboxState(state);

      return buildToolResult({
        success: true,
        provider: "SLACK",
        toolName: "sandbox_reclaim_license",
        executionMode: "SANDBOX",
        status: "SUCCESSFUL",
        message: `Sandbox license for ${application} reclaimed from ${employeeEmail}`,
        data: state.licenses[key],
      });
    },
  },
];
