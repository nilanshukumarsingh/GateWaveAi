import type { ApiResponse, AuthenticatedUser } from "@gateweave/shared";
import { apiClient } from "../lib/apiClient";

export async function login(email: string, password: string): Promise<AuthenticatedUser> {
  const response = await apiClient.post<ApiResponse<{ user: AuthenticatedUser }>>("/auth/login", {
    email,
    password,
  });
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Login failed");
  }
  return response.data.data.user;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const response = await apiClient.get<ApiResponse<{ user: AuthenticatedUser }>>("/auth/me");
    return response.data.data?.user ?? null;
  } catch {
    return null;
  }
}
