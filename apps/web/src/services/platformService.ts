import { apiClient } from "../lib/apiClient";

export const workflowsApi = {
  list: async (params?: { workflowType?: string; status?: string }) => {
    const res = await apiClient.get("/workflows", { params });
    return res.data.data.workflows;
  },
  get: async (id: string) => {
    const res = await apiClient.get(`/workflows/${id}`);
    return res.data.data.workflow;
  },
  initiateOffboard: async (
    employeeId: string,
    payload: { exitDate: string; exitReason: string; additionalInstructions?: string }
  ) => {
    const res = await apiClient.post(`/employees/${employeeId}/offboard`, payload);
    return res.data.data.workflow;
  },
  initiateOnboard: async (payload: {
    employeeCode: string;
    fullName: string;
    email: string;
    designation: string;
    departmentId: string;
    joiningDate: string;
    managerId?: string | null;
    buddyId?: string | null;
  }) => {
    const res = await apiClient.post("/workflows/onboard", payload);
    return res.data.data.workflow;
  },
  initiateRoleTransition: async (
    employeeId: string,
    payload: { newDesignation: string; newDepartmentId: string }
  ) => {
    const res = await apiClient.post(`/employees/${employeeId}/role-transition`, payload);
    return res.data.data.workflow;
  },
  scan: async (workflowId: string) => {
    const res = await apiClient.post(`/workflows/${workflowId}/scan`);
    return res.data.data;
  },
  generatePlan: async (workflowId: string) => {
    const res = await apiClient.post(`/workflows/${workflowId}/generate-plan`);
    return res.data.data.workflow;
  },
  submitForApproval: async (workflowId: string) => {
    const res = await apiClient.post(`/workflows/${workflowId}/submit-for-approval`);
    return res.data.data.workflow;
  },
  execute: async (workflowId: string) => {
    const res = await apiClient.post(`/workflows/${workflowId}/execute`);
    return res.data.data;
  },
  retryAction: async (workflowId: string, actionId: string) => {
    const res = await apiClient.post(`/workflows/${workflowId}/actions/${actionId}/retry`);
    return res.data.data;
  },
  verifyAction: async (workflowId: string, actionId: string) => {
    const res = await apiClient.post(`/workflows/${workflowId}/actions/${actionId}/verify`);
    return res.data.data;
  },
  manualCompleteAction: async (workflowId: string, actionId: string, evidenceNotes: string) => {
    const res = await apiClient.post(
      `/workflows/${workflowId}/actions/${actionId}/manual-completion`,
      { evidenceNotes }
    );
    return res.data.data.workflow;
  },
  getReport: async (workflowId: string) => {
    const res = await apiClient.get(`/workflows/${workflowId}/report`);
    return res.data.data.report;
  },
  toggleOnboardingTask: async (taskId: string, isCompleted: boolean) => {
    const res = await apiClient.patch(`/workflows/onboarding-tasks/${taskId}`, { isCompleted });
    return res.data.data.task;
  },
};

export const approvalsApi = {
  list: async (status?: string) => {
    const res = await apiClient.get("/approvals", { params: status ? { status } : undefined });
    return res.data.data.approvals;
  },
  approve: async (id: string, comments?: string) => {
    const res = await apiClient.post(`/approvals/${id}/approve`, { comments });
    return res.data.data.approval;
  },
  reject: async (id: string, comments?: string) => {
    const res = await apiClient.post(`/approvals/${id}/reject`, { comments });
    return res.data.data.approval;
  },
};

export const governanceApi = {
  listRisks: async (params?: { severity?: string; status?: string }) => {
    const res = await apiClient.get("/risks", { params });
    return res.data.data.findings;
  },
  scanRisks: async () => {
    const res = await apiClient.post("/risks/scan");
    return res.data.data;
  },
  resolveRisk: async (id: string) => {
    const res = await apiClient.patch(`/risks/${id}/resolve`);
    return res.data.data;
  },
  listHardware: async () => {
    const res = await apiClient.get("/hardware");
    return res.data.data.assets;
  },
  createHardware: async (payload: {
    assetTag: string;
    name: string;
    assetType: string;
    serialNumber?: string;
  }) => {
    const res = await apiClient.post("/hardware", payload);
    return res.data.data.asset;
  },
  assignHardware: async (id: string, employeeId: string) => {
    await apiClient.post(`/hardware/${id}/assign`, { employeeId });
  },
  confirmHardwareReturn: async (id: string) => {
    await apiClient.post(`/hardware/${id}/confirm-return`);
  },
  listSubscriptions: async () => {
    const res = await apiClient.get("/subscriptions");
    return res.data.data;
  },
  reclaimLicense: async (assignmentId: string) => {
    await apiClient.post(`/subscriptions/assignments/${assignmentId}/reclaim`);
  },
  listKnowledge: async (params?: { search?: string; category?: string }) => {
    const res = await apiClient.get("/knowledge", { params });
    return res.data.data.documents;
  },
  createKnowledge: async (payload: {
    title: string;
    category: string;
    content: string;
    source: string;
  }) => {
    const res = await apiClient.post("/knowledge", payload);
    return res.data.data.document;
  },
  copilotHistory: async () => {
    const res = await apiClient.get("/copilot/history");
    return res.data.data.messages;
  },
  copilotChat: async (message: string) => {
    const res = await apiClient.post("/copilot/chat", { message });
    return res.data.data;
  },
  listAuditLogs: async (params?: { action?: string; executionMode?: string }) => {
    const res = await apiClient.get("/audit-logs", { params });
    return res.data.data.logs;
  },
  listAccessRequests: async () => {
    const res = await apiClient.get("/access-requests");
    return res.data.data;
  },
  createAccessRequest: async (payload: {
    applicationId: string;
    resourceName: string;
    requestedPermission: string;
    justification: string;
    duration: string;
  }) => {
    const res = await apiClient.post("/access-requests", payload);
    return res.data.data;
  },
  provisionAccessRequest: async (id: string) => {
    const res = await apiClient.post(`/access-requests/${id}/provision`);
    return res.data.data;
  },
  processExpiredAccess: async () => {
    const res = await apiClient.post("/access-requests/process-expired");
    return res.data.data;
  },
  listApplications: async () => {
    const res = await apiClient.get("/org/applications");
    return res.data.data.applications;
  },
  listUsers: async () => {
    const res = await apiClient.get("/org/users");
    return res.data.data.users;
  },
  updateUserRole: async (id: string, payload: { role?: string; isActive?: boolean }) => {
    await apiClient.patch(`/org/users/${id}/role`, payload);
  },
  getAiStatus: async () => {
    const res = await apiClient.get("/org/ai-status");
    return res.data.data;
  },
  getGovernanceSettings: async () => {
    const res = await apiClient.get("/org/governance-settings");
    return res.data.data;
  },
  updateGovernanceSettings: async (payload: {
    defaultGrantDurationHours: number;
    maxTemporaryGrantDays: number;
    highRiskMaxDurationHours: number;
    approvalWindowDays: number;
  }) => {
    const res = await apiClient.patch("/org/governance-settings", payload);
    return res.data.data;
  },
  listMappings: async () => {
    const res = await apiClient.get("/mappings");
    return res.data.data.mappings;
  },
  saveMapping: async (payload: {
    employeeId: string;
    provider: string;
    externalAccountId: string;
    externalResourceId?: string;
    resourceLabel?: string;
  }) => {
    const res = await apiClient.post("/mappings", payload);
    return res.data.data.mapping;
  },
  deleteMapping: async (id: string) => {
    await apiClient.delete(`/mappings/${id}`);
  },
  resetSandbox: async () => {
    const res = await apiClient.post("/dev/reset-sandbox");
    return res.data.data;
  },
};
