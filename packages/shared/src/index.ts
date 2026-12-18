export const USER_ROLES = [
  "ORG_ADMIN",
  "HR_ADMIN",
  "IT_ADMIN",
  "MANAGER",
  "EMPLOYEE",
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LIFECYCLE_STATUSES = [
  "PRE_BOARDING",
  "ONBOARDING",
  "ACTIVE",
  "OFFBOARDING",
  "OFFBOARDED",
] as const;
export type LifecycleStatus = (typeof LIFECYCLE_STATUSES)[number];

export const EXECUTION_MODES = ["LIVE", "SANDBOX"] as const;
export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const INTEGRATION_PROVIDERS = [
  "GITHUB",
  "GOOGLE_DRIVE",
  "GOOGLE_DOCS",
  "DISCORD",
  "GOOGLE_WORKSPACE",
  "SLACK",
  "JIRA",
] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: Record<string, unknown>;
}

export interface HealthStatus {
  service: string;
  status: "ok" | "degraded";
  backend: "up";
  database: "connected" | "disconnected" | "not_configured";
  timestamp: string;
  uptimeSeconds: number;
}

export interface AuthenticatedUser {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  employeeId: string | null;
}

export interface DepartmentDto {
  id: string;
  name: string;
  description: string | null;
}

export interface EmployeeSummaryDto {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  lifecycleStatus: LifecycleStatus;
  joiningDate: string;
  exitDate: string | null;
  department: {
    id: string;
    name: string;
  };
  manager: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}

export interface EmployeeDetailDto extends EmployeeSummaryDto {
  organizationId: string;
  userId: string | null;
  buddy: {
    id: string;
    fullName: string;
    email: string;
  } | null;
  resourceCounts: {
    activeAccessGrants: number;
    assignedHardware: number;
    activeLicenses: number;
    activeWorkflows: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface DigitalFootprintDto {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    email: string;
    designation: string;
    lifecycleStatus: LifecycleStatus;
  };
  dataOriginNote: string;
  applicationAccess: Array<{
    id: string;
    applicationName: string;
    provider: IntegrationProvider | null;
    externalAccountId: string | null;
    externalResourceId: string | null;
    resourceName: string;
    permissionLevel: string;
    accessStatus: string;
    riskLevel: string;
    expiresAt: string | null;
    verifiedAt: string | null;
    dataSource: "DATABASE_INVENTORY" | "LIVE_INTEGRATION_EVIDENCE" | "SANDBOX_DATA";
  }>;
  hardwareAssets: Array<{
    id: string;
    assetName: string;
    assetTag: string;
    assetType: string;
    assignmentStatus: string;
    assignedAt: string | null;
    returnedAt: string | null;
    dataSource: "DATABASE_INVENTORY";
  }>;
  softwareLicenses: Array<{
    id: string;
    applicationName: string;
    subscriptionPlan: string;
    assignmentStatus: string;
    costPerSeat: string;
    currency: string;
    billingCycle: string;
    dataSource: "DATABASE_INVENTORY";
  }>;
  workflows: Array<{
    id: string;
    workflowType: string;
    status: string;
    riskLevel: string | null;
    aiSummary: string | null;
    startedAt: string;
    actionCounts: {
      pending: number;
      pendingApprovals: number;
      failed: number;
      verified: number;
    };
  }>;
  summary: {
    totalAssignedApplications: number;
    activeAccessGrants: number;
    highRiskAccessGrants: number;
    assignedHardware: number;
    activeSoftwareLicenses: number;
    pendingWorkflowActions: number;
    potentialMonthlyLicenseSavings: Record<string, number>;
  };
}

export interface DashboardOverviewDto {
  scope: "ORGANIZATION" | "MANAGER_TEAM" | "SELF";
  metrics: {
    totalEmployees: number;
    activeEmployees: number;
    upcomingHires: number;
    onboardingEmployees: number;
    offboardingEmployees: number;
    pendingApprovals: number;
    recordedActiveAccessGrants: number;
    assignedHardware: number;
    activeSoftwareLicenses: number;
    potentialMonthlyLicenseSavings: Record<string, number>;
  };
  recentAuditActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    actorId: string | null;
    actorType: string;
    executionMode: ExecutionMode | null;
    createdAt: string;
  }>;
}

export type McpToolClassification = "READ" | "WRITE";

export interface McpToolMetadata {
  name: string;
  description: string;
  provider: IntegrationProvider;
  classification: McpToolClassification;
  requiresApproval: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  supportedModes: ExecutionMode[];
  inputSchema?: Record<string, unknown>;
}

export interface McpToolExecutionResult<T = Record<string, unknown>> {
  success: boolean;
  provider: IntegrationProvider;
  toolName: string;
  executionMode: ExecutionMode;
  status: "SUCCESSFUL" | "FAILED" | "MANUAL_REVIEW" | "NOT_CONFIGURED";
  message: string;
  data: T;
  executedAt: string;
  errorCode?: string;
}

export interface VerificationResult<T = Record<string, unknown>> {
  verified: boolean;
  executionMode: ExecutionMode;
  expectedState: string;
  observedState: string;
  checkedAt: string;
  evidence: T;
  limitations?: string[];
}

export interface IntegrationDto {
  id: string;
  provider: IntegrationProvider;
  displayName: string;
  connectionStatus: "NOT_CONFIGURED" | "CONNECTED" | "DISCONNECTED" | "ERROR" | "SANDBOX_ONLY";
  executionMode: ExecutionMode;
  supportedCapabilities: string[];
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface FootprintScanResultDto {
  employeeId: string;
  scannedAt: string;
  recordedResources: DigitalFootprintDto["applicationAccess"];
  discoveredExternalResources: Array<{
    provider: IntegrationProvider;
    executionMode: ExecutionMode;
    externalAccountId: string;
    resourceName: string;
    permissionLevel: string;
    source: "LIVE_PROVIDER" | "SANDBOX_STATE";
  }>;
  activePermissions: string[];
  missingPermissions: string[];
  discrepancies: Array<{
    type: "UNRECORDED_EXTERNAL_ACCESS" | "MISSING_EXTERNAL_ACCESS" | "PERMISSION_MISMATCH";
    provider: IntegrationProvider;
    resourceName: string;
    details: string;
  }>;
  hardwareAssets: DigitalFootprintDto["hardwareAssets"];
  licenseAssignments: DigitalFootprintDto["softwareLicenses"];
  uncheckedProviders: Array<{
    provider: IntegrationProvider;
    reason: string;
  }>;
}
