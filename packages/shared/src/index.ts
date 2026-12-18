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
