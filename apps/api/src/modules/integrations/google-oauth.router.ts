import {
  getGoogleOAuthConfig,
  isGoogleConfigured,
} from "@gateweave/mcp-lifecycle-server";
import { ConnectionStatus, ExecutionMode } from "@prisma/client";
import { Router } from "express";
import { google } from "googleapis";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";

export const googleOAuthRouter = Router();

const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/documents",
];

function buildOAuthClient() {
  const cfg = getGoogleOAuthConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.redirectUri) {
    throw new AppError(
      400,
      "GOOGLE_OAUTH_NOT_CONFIGURED",
      "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI must be configured in apps/api/.env"
    );
  }
  return new google.auth.OAuth2(cfg.clientId, cfg.clientSecret, cfg.redirectUri);
}

googleOAuthRouter.get(
  "/status",
  authenticate,
  organizationScope,
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  (_req, res) => {
    const cfg = getGoogleOAuthConfig();
    sendSuccess(res, {
      clientConfigured: Boolean(cfg.clientId && cfg.clientSecret && cfg.redirectUri),
      refreshTokenConfigured: isGoogleConfigured(),
      redirectUriConfigured: Boolean(cfg.redirectUri),
    });
  }
);

googleOAuthRouter.get(
  "/connect",
  authenticate,
  organizationScope,
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  (req, res, next) => {
    try {
      const client = buildOAuthClient();
      const state = jwt.sign(
        {
          orgId: req.auth!.organizationId,
          userId: req.auth!.userId,
          purpose: "google_oauth",
        },
        env.JWT_SECRET,
        { expiresIn: "10m" }
      );

      const authUrl = client.generateAuthUrl({
        access_type: "offline",
        prompt: "consent",
        scope: GOOGLE_SCOPES,
        state,
      });

      sendSuccess(res, { authUrl });
    } catch (error) {
      next(error);
    }
  }
);

googleOAuthRouter.get("/callback", async (req, res, next) => {
  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";

    if (!code || !state) {
      throw new AppError(400, "INVALID_OAUTH_CALLBACK", "Missing OAuth code or state parameter");
    }

    let statePayload: { orgId: string; userId: string; purpose: string };
    try {
      statePayload = jwt.verify(state, env.JWT_SECRET) as {
        orgId: string;
        userId: string;
        purpose: string;
      };
    } catch {
      throw new AppError(400, "INVALID_OAUTH_STATE", "Invalid or expired OAuth state token");
    }

    if (statePayload.purpose !== "google_oauth") {
      throw new AppError(400, "INVALID_OAUTH_STATE", "Invalid OAuth state purpose");
    }

    const client = buildOAuthClient();
    const { tokens } = await client.getToken(code);

    if (tokens.refresh_token) {
      process.env.GOOGLE_REFRESH_TOKEN = tokens.refresh_token;
    }

    const googleIntegrations = await prisma.integration.findMany({
      where: {
        organizationId: statePayload.orgId,
        provider: { in: ["GOOGLE_DRIVE", "GOOGLE_DOCS"] },
      },
    });

    for (const item of googleIntegrations) {
      const existingMeta = (item.configurationMetadata as Record<string, unknown> | null) ?? {};
      await prisma.integration.update({
        where: { id: item.id },
        data: {
          connectionStatus: ConnectionStatus.CONNECTED,
          executionMode: ExecutionMode.LIVE,
          lastSyncedAt: new Date(),
          configurationMetadata: { ...existingMeta, lastError: null },
        },
      });
    }

    await recordAuditLog({
      organizationId: statePayload.orgId,
      actorId: statePayload.userId,
      actorType: "USER",
      action: "GOOGLE_OAUTH_CONNECTED",
      entityType: "Integration",
      entityId: "GOOGLE_DRIVE",
      executionMode: ExecutionMode.LIVE,
      metadata: {
        hasRefreshToken: Boolean(tokens.refresh_token || process.env.GOOGLE_REFRESH_TOKEN),
      },
    });

    res.redirect(`${env.FRONTEND_URL}/integrations?google=connected`);
  } catch (error) {
    next(error);
  }
});
