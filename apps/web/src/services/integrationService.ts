import type { ApiResponse, IntegrationDto, McpToolMetadata } from "@gateweave/shared";
import { apiClient } from "../lib/apiClient";

export async function fetchIntegrations(): Promise<IntegrationDto[]> {
  const response = await apiClient.get<ApiResponse<{ integrations: IntegrationDto[] }>>(
    "/integrations"
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch integrations");
  }
  return response.data.data.integrations;
}

export async function testIntegration(id: string): Promise<IntegrationDto> {
  const response = await apiClient.post<ApiResponse<{ integration: IntegrationDto }>>(
    `/integrations/${id}/test`
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Connection test failed");
  }
  return response.data.data.integration;
}

export async function updateIntegrationMode(
  id: string,
  executionMode: "LIVE" | "SANDBOX"
): Promise<IntegrationDto> {
  const response = await apiClient.patch<ApiResponse<{ integration: IntegrationDto }>>(
    `/integrations/${id}`,
    { executionMode }
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to update execution mode");
  }
  return response.data.data.integration;
}

export async function disconnectIntegration(id: string): Promise<IntegrationDto> {
  const response = await apiClient.post<ApiResponse<{ integration: IntegrationDto }>>(
    `/integrations/${id}/disconnect`
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to disconnect integration");
  }
  return response.data.data.integration;
}

export async function fetchMcpTools(): Promise<McpToolMetadata[]> {
  const response = await apiClient.get<ApiResponse<{ tools: McpToolMetadata[] }>>("/mcp/tools");
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to discover MCP tools");
  }
  return response.data.data.tools;
}

export async function getGoogleConnectUrl(): Promise<string> {
  const response = await apiClient.get<ApiResponse<{ authUrl: string }>>(
    "/integrations/google/connect"
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to start Google OAuth");
  }
  return response.data.data.authUrl;
}
