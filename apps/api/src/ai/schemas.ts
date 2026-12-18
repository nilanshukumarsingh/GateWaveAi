import { INTEGRATION_PROVIDERS } from "@gateweave/shared";
import { z } from "zod";

export const ALLOWLISTED_MCP_TOOL_NAMES = [
  "github_remove_collaborator",
  "github_add_collaborator",
  "drive_grant_permission",
  "drive_revoke_permission",
  "drive_transfer_ownership",
  "docs_create_document",
  "docs_write_document",
  "discord_assign_role",
  "discord_remove_role",
  "discord_send_notification",
  "sandbox_suspend_workspace_user",
  "sandbox_revoke_oauth_grant",
  "sandbox_deactivate_slack_member",
  "sandbox_transfer_document_ownership",
  "sandbox_reassign_jira_task",
  "sandbox_reclaim_license",
] as const;

export const recommendedActionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  provider: z.enum(INTEGRATION_PROVIDERS).nullable(),
  resourceIdentifier: z.string().min(1),
  toolName: z.string().nullable(),
  toolArguments: z.record(z.unknown()).default({}),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  executionMode: z.enum(["LIVE", "SANDBOX"]),
  requiredApprovalRoles: z.array(z.enum(["MANAGER", "IT_ADMIN", "HR_ADMIN", "ORG_ADMIN"])),
  expectedVerificationState: z.string().min(1),
  dependencyIds: z.array(z.string()).default([]),
  reason: z.string().min(1),
  isManualReview: z.boolean().default(false),
});

export const offboardingAnalysisSchema = z.object({
  source: z.enum(["GEMINI", "DETERMINISTIC_DEMO"]),
  model: z.string(),
  overallRiskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  riskScore: z.number().int().min(0).max(100),
  riskBreakdown: z.array(
    z.object({
      factor: z.string(),
      points: z.number().int().min(0),
      evidence: z.string(),
    })
  ),
  executiveSummary: z.string(),
  identifiedRisks: z.array(
    z.object({
      title: z.string(),
      severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
      description: z.string(),
      evidenceRef: z.string(),
    })
  ),
  recommendedActions: z.array(recommendedActionSchema),
  requiredApprovals: z.array(z.enum(["MANAGER", "IT_ADMIN"])),
  unresolvedLimitations: z.array(z.string()),
});

export const onboardingRecommendationSchema = z.object({
  source: z.enum(["GEMINI", "DETERMINISTIC_DEMO"]),
  model: z.string(),
  summary: z.string(),
  applications: z.array(
    z.object({
      applicationName: z.string(),
      permissionLevel: z.string(),
      reason: z.string(),
      requiresApproval: z.boolean(),
    })
  ),
  repositories: z.array(z.string()),
  documents: z.array(z.string()),
  discordRoles: z.array(z.string()),
  hardwareRequirements: z.array(z.string()),
  softwareLicenses: z.array(z.string()),
  milestones: z.object({
    DAY_1: z.array(z.string()),
    DAY_30: z.array(z.string()),
    DAY_60: z.array(z.string()),
    DAY_90: z.array(z.string()),
  }),
});

export const tempAccessEvaluationSchema = z.object({
  source: z.enum(["GEMINI", "DETERMINISTIC_DEMO"]),
  model: z.string(),
  policyAligned: z.boolean(),
  isExcessive: z.boolean(),
  suggestedLowerPermission: z.string().nullable(),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  summary: z.string(),
  policyReferences: z.array(
    z.object({
      title: z.string(),
      source: z.string(),
      excerpt: z.string(),
    })
  ),
});

export const roleTransitionPlanSchema = z.object({
  source: z.enum(["GEMINI", "DETERMINISTIC_DEMO"]),
  model: z.string(),
  summary: z.string(),
  permissionsToKeep: z.array(z.string()),
  obsoletePermissions: z.array(z.string()),
  missingRequiredPermissions: z.array(z.string()),
  knowledgeTransferTasks: z.array(z.string()),
  recommendedActions: z.array(recommendedActionSchema),
});

export const copilotResponseSchema = z.object({
  source: z.enum(["GEMINI", "DETERMINISTIC_DEMO"]),
  model: z.string(),
  answer: z.string(),
  policyReferences: z
    .array(
      z.object({
        title: z.string(),
        source: z.string(),
        excerpt: z.string(),
      })
    )
    .default([]),
  limitations: z.string().nullable().default(null),
  proposedAction: z
    .object({
      title: z.string(),
      targetResource: z.string(),
      reason: z.string(),
      riskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
      requiredApproval: z.string(),
      actionType: z.string(),
    })
    .nullable()
    .default(null),
});

export type OffboardingAnalysis = z.infer<typeof offboardingAnalysisSchema>;
export type OnboardingRecommendation = z.infer<typeof onboardingRecommendationSchema>;
export type TempAccessEvaluation = z.infer<typeof tempAccessEvaluationSchema>;
export type RoleTransitionPlan = z.infer<typeof roleTransitionPlanSchema>;
export type CopilotResponse = z.infer<typeof copilotResponseSchema>;
