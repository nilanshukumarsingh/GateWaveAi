import { EXECUTION_MODES } from "@gateweave/shared";
import { Router } from "express";
import { z } from "zod";
import { discoverMcpTools } from "../../mcp/registry.service.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { googleOAuthRouter } from "./google-oauth.router.js";
import {
  disconnectIntegration,
  getIntegrationTools,
  listOrganizationIntegrations,
  testIntegrationConnection,
  updateIntegrationConfig,
} from "./integrations.service.js";

export const integrationsRouter = Router();
export const mcpRouter = Router();

const idParamSchema = z.object({
  id: z.string().uuid("Invalid integration ID"),
});

const patchIntegrationSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120).optional(),
    executionMode: z.enum(EXECUTION_MODES).optional(),
    configurationMetadata: z.record(z.unknown()).optional(),
  })
  .strict();

// Google OAuth callback must remain reachable without session cookie if redirected from Google,
// but validates signed CSRF state JWT internally. /connect and /status enforce admin auth.
integrationsRouter.use("/google", googleOAuthRouter);

integrationsRouter.use(authenticate, organizationScope);

integrationsRouter.get("/", async (req, res, next) => {
  try {
    const integrations = await listOrganizationIntegrations(req.auth!.organizationId);
    sendSuccess(res, { integrations });
  } catch (error) {
    next(error);
  }
});

integrationsRouter.post(
  "/:id/test",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = idParamSchema.parse(req.params);
      const result = await testIntegrationConnection(req.auth!, id);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

integrationsRouter.patch(
  "/:id",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = idParamSchema.parse(req.params);
      const body = patchIntegrationSchema.parse(req.body);
      const integration = await updateIntegrationConfig(req.auth!, id, body);
      sendSuccess(res, { integration });
    } catch (error) {
      next(error);
    }
  }
);

integrationsRouter.post(
  "/:id/disconnect",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = idParamSchema.parse(req.params);
      const integration = await disconnectIntegration(req.auth!, id);
      sendSuccess(res, { integration });
    } catch (error) {
      next(error);
    }
  }
);

integrationsRouter.get("/:id/tools", async (req, res, next) => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const result = await getIntegrationTools(req.auth!.organizationId, id);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

mcpRouter.use(authenticate, organizationScope);

mcpRouter.get("/tools", async (_req, res, next) => {
  try {
    const tools = await discoverMcpTools();
    sendSuccess(res, { tools });
  } catch (error) {
    next(error);
  }
});
