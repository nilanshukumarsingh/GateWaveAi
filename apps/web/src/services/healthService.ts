import type { ApiResponse, HealthStatus } from "@gateweave/shared";
import { apiClient } from "../lib/apiClient";

export async function fetchHealthStatus(): Promise<HealthStatus> {
  const response = await apiClient.get<ApiResponse<HealthStatus>>("/health");
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch health status");
  }
  return response.data.data;
}
