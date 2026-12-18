import { google } from "googleapis";
import { ProviderToolError } from "../utils/errors.js";

export function getGoogleOAuthConfig() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID?.trim() || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
    redirectUri: process.env.GOOGLE_REDIRECT_URI?.trim() || "",
    refreshToken: process.env.GOOGLE_REFRESH_TOKEN?.trim() || "",
  };
}

export function isGoogleConfigured(): boolean {
  const cfg = getGoogleOAuthConfig();
  return Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
}

export function createGoogleOAuthClient() {
  const cfg = getGoogleOAuthConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new ProviderToolError(
      "NOT_CONFIGURED",
      "Google OAuth credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN) are not configured"
    );
  }

  const auth = new google.auth.OAuth2(
    cfg.clientId,
    cfg.clientSecret,
    cfg.redirectUri || undefined
  );
  auth.setCredentials({ refresh_token: cfg.refreshToken });
  return auth;
}

export function mapGoogleApiError(error: unknown): ProviderToolError {
  if (error instanceof ProviderToolError) return error;
  const errObj = error as { code?: number; status?: number; message?: string };
  const status = errObj?.code ?? errObj?.status;
  const message = errObj?.message || "Google API request failed";

  if (status === 401) {
    return new ProviderToolError("INVALID_TOKEN", message, 401, false);
  }
  if (status === 403) {
    return new ProviderToolError("INSUFFICIENT_PERMISSIONS", message, 403, false);
  }
  if (status === 404) {
    return new ProviderToolError("RESOURCE_NOT_FOUND", message, 404, false);
  }
  if (status === 429 || (status && status >= 500)) {
    return new ProviderToolError("PROVIDER_TRANSIENT_ERROR", message, status, true);
  }
  return new ProviderToolError("GOOGLE_API_ERROR", message, status, false);
}
