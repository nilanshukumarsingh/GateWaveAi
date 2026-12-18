import { apiClient } from "../lib/apiClient";

export interface PrivacyRequestRow {
  id: string;
  reference: string;
  requestType: string;
  status: string;
  identityStatus: string;
  subjectCategory: string;
  requesterName: string;
  requesterEmail: string;
  dueAt: string;
  executionMode: string;
  createdAt: string;
  updatedAt: string;
  _count?: { items: number; actions: number; approvals: number };
}

export const privacyApi = {
  submit: async (payload: Record<string, unknown>) => (await apiClient.post("/privacy/public/requests", payload)).data.data,
  verifyEmail: async (token: string) => (await apiClient.post("/privacy/public/verify", { token })).data.data,
  track: async (reference: string, trackingToken: string) => (await apiClient.post("/privacy/public/track", { reference, trackingToken })).data.data,
  dashboard: async () => (await apiClient.get("/privacy/dashboard")).data.data,
  requests: async (): Promise<PrivacyRequestRow[]> => (await apiClient.get("/privacy/requests")).data.data.requests,
  get: async (id: string) => (await apiClient.get(`/privacy/requests/${id}`)).data.data.request,
  verifyIdentity: async (id: string, evidence: string) => (await apiClient.post(`/privacy/requests/${id}/verify-identity`, { evidence })).data.data.request,
  discover: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/discover`)).data.data.request,
  classify: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/classify`)).data.data,
  evaluatePolicy: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/evaluate-policy`)).data.data,
  generatePlan: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/generate-plan`)).data.data.request,
  submitApproval: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/submit-approval`)).data.data.request,
  decide: async (approvalId: string, decision: "approve" | "reject", comments: string) => (await apiClient.post(`/privacy/approvals/${approvalId}/${decision}`, { comments })).data.data.approval,
  execute: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/execute`)).data.data.request,
  close: async (id: string, reason: string) => (await apiClient.post(`/privacy/requests/${id}/close`, { reason })).data.data.request,
  reopen: async (id: string) => (await apiClient.post(`/privacy/requests/${id}/reopen`)).data.data.request,
  policies: async () => (await apiClient.get("/privacy/policies")).data.data.policies,
  createPolicy: async (payload: Record<string, unknown>) => (await apiClient.post("/privacy/policies", payload)).data.data.policy,
  holds: async () => (await apiClient.get("/privacy/legal-holds")).data.data.holds,
  createHold: async (payload: Record<string, unknown>) => (await apiClient.post("/privacy/legal-holds", payload)).data.data.hold,
  releaseHold: async (id: string) => (await apiClient.post(`/privacy/legal-holds/${id}/release`)).data.data.hold,
  download: async (id: string) => (await apiClient.get(`/privacy/exports/${id}/download`, { responseType: "blob" })).data as Blob,
  capabilities: async () => (await apiClient.get("/privacy/connectors/capabilities")).data.data.sources,
};
