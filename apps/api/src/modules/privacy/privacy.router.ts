import { UserRole, PrivacyRequestType, PrivacySubjectCategory } from "@prisma/client";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  assignPrivacyRequest,
  classifyPrivacyData,
  closePrivacyRequest,
  createLegalHold,
  createPrivacyPolicy,
  createPublicRequest,
  decidePrivacyApproval,
  discoverPrivacyData,
  downloadPrivacyExport,
  evaluatePrivacyPolicy,
  executePrivacyPlan,
  generatePrivacyPlan,
  getConnectorCapabilities,
  getPrivacyDashboard,
  getPrivacyRequest,
  listLegalHolds,
  listPrivacyPolicies,
  listPrivacyRequests,
  releaseLegalHold,
  reopenPrivacyRequest,
  submitPrivacyApproval,
  trackPublicRequest,
  verifyPrivacyIdentity,
  verifyPublicEmail,
} from "./privacy.service.js";

export const privacyRouter = Router();
// Privacy queue and approval state must refresh across reviewer accounts and
// after mutations. Avoid conditional 304 responses carrying stale client data.
privacyRouter.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  delete req.headers["if-none-match"];
  delete req.headers["if-modified-since"];
  next();
});
const internalRoles = [UserRole.ORG_ADMIN, UserRole.HR_ADMIN, UserRole.IT_ADMIN];
const publicLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 12, standardHeaders: true, legacyHeaders: false });
// Public request IDs are generated with 128 bits of entropy and encoded as 32
// hexadecimal characters. Prisma's default UUID IDs (36 characters) are also
// used for related records, so accept both canonical forms here.
const idParam = z.object({ id: z.string().regex(/^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i) });

const publicRequestSchema = z.object({
  organizationSlug: z.string().trim().min(2).max(80),
  requesterName: z.string().trim().min(2).max(120),
  requesterEmail: z.string().trim().email().max(254),
  subjectCategory: z.nativeEnum(PrivacySubjectCategory),
  requestType: z.nativeEnum(PrivacyRequestType),
  description: z.string().trim().min(10).max(3000),
  privacyNoticeAccepted: z.literal(true),
  framework: z.literal("INTERNAL_TARGET").default("INTERNAL_TARGET"),
  correctionField: z.enum(["phone", "phoneNumber", "address", "email"]).optional(),
  correctionValue: z.string().trim().max(500).optional(),
});

privacyRouter.post("/public/requests", publicLimiter, async (req, res, next) => {
  try {
    const input = publicRequestSchema.parse(req.body);
    const result = await createPublicRequest(input);
    sendSuccess(res, result, 201);
  } catch (error) { next(error); }
});

privacyRouter.post("/public/verify", publicLimiter, async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string().min(40).max(180) }).parse(req.body);
    sendSuccess(res, await verifyPublicEmail(token));
  } catch (error) { next(error); }
});

privacyRouter.post("/public/track", publicLimiter, async (req, res, next) => {
  try {
    const { reference, trackingToken } = z.object({ reference: z.string().min(8).max(32), trackingToken: z.string().min(32).max(100) }).parse(req.body);
    sendSuccess(res, await trackPublicRequest(reference, trackingToken));
  } catch (error) { next(error); }
});

privacyRouter.use(authenticate, organizationScope, authorizeRoles(...internalRoles));

privacyRouter.get("/dashboard", async (req, res, next) => {
  try { sendSuccess(res, await getPrivacyDashboard(req.auth!.organizationId)); }
  catch (error) { next(error); }
});

privacyRouter.get("/connectors/capabilities", async (req, res, next) => {
  try { sendSuccess(res, { sources: await getConnectorCapabilities(req.auth!.organizationId) }); }
  catch (error) { next(error); }
});

privacyRouter.get("/requests", async (req, res, next) => {
  try { sendSuccess(res, { requests: await listPrivacyRequests(req.auth!.organizationId) }); }
  catch (error) { next(error); }
});

privacyRouter.get("/requests/:id", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { request: await getPrivacyRequest(req.auth!.organizationId, id) });
  } catch (error) { next(error); }
});

privacyRouter.patch("/requests/:id", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const { assignedToId } = z.object({ assignedToId: z.string().uuid().nullable().optional() }).parse(req.body);
    sendSuccess(res, { request: await assignPrivacyRequest(req.auth!, id, assignedToId ?? undefined) });
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/verify-identity", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const { evidence } = z.object({ evidence: z.string().trim().min(12).max(1000) }).parse(req.body);
    sendSuccess(res, { request: await verifyPrivacyIdentity(req.auth!, id, evidence) });
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/discover", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { request: await discoverPrivacyData(req.auth!, id) });
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/classify", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, await classifyPrivacyData(req.auth!, id));
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/evaluate-policy", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, await evaluatePrivacyPolicy(req.auth!, id));
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/generate-plan", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { request: await generatePrivacyPlan(req.auth!, id) });
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/submit-approval", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { request: await submitPrivacyApproval(req.auth!, id) });
  } catch (error) { next(error); }
});

privacyRouter.post("/approvals/:id/approve", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const { comments } = z.object({ comments: z.string().trim().min(3).max(500) }).parse(req.body);
    sendSuccess(res, { approval: await decidePrivacyApproval(req.auth!, id, "APPROVED", comments) });
  } catch (error) { next(error); }
});

privacyRouter.post("/approvals/:id/reject", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const { comments } = z.object({ comments: z.string().trim().min(3).max(500) }).parse(req.body);
    sendSuccess(res, { approval: await decidePrivacyApproval(req.auth!, id, "REJECTED", comments) });
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/execute", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { request: await executePrivacyPlan(req.auth!, id) });
  } catch (error) { next(error); }
});

privacyRouter.get("/exports/:id/download", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const bundle = await downloadPrivacyExport(req.auth!, id);
    res.type("application/json").attachment(`privacy-response-${new Date().toISOString().slice(0, 10)}.json`).send(JSON.stringify(bundle, null, 2));
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/close", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const { reason } = z.object({ reason: z.string().trim().min(8).max(500) }).parse(req.body);
    sendSuccess(res, { request: await closePrivacyRequest(req.auth!, id, reason) });
  } catch (error) { next(error); }
});

privacyRouter.post("/requests/:id/reopen", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { request: await reopenPrivacyRequest(req.auth!, id) });
  } catch (error) { next(error); }
});

privacyRouter.get("/policies", async (req, res, next) => {
  try { sendSuccess(res, { policies: await listPrivacyPolicies(req.auth!.organizationId) }); }
  catch (error) { next(error); }
});

privacyRouter.post("/policies", authorizeRoles(UserRole.ORG_ADMIN, UserRole.HR_ADMIN), async (req, res, next) => {
  try {
    const input = z.object({ name: z.string().trim().min(3).max(120), dataCategory: z.string().trim().min(2).max(80), jurisdiction: z.string().trim().min(2).max(80), retentionDays: z.number().int().min(0).max(36500).optional(), legalBasis: z.string().trim().min(5).max(500), erasureEligible: z.boolean(), anonymizeEligible: z.boolean(), approvalRole: z.nativeEnum(UserRole).refine((role) => [UserRole.ORG_ADMIN, UserRole.HR_ADMIN, UserRole.IT_ADMIN].some((allowed) => allowed === role)) }).parse(req.body);
    sendSuccess(res, { policy: await createPrivacyPolicy(req.auth!, input) }, 201);
  } catch (error) { next(error); }
});

privacyRouter.get("/legal-holds", async (req, res, next) => {
  try { sendSuccess(res, { holds: await listLegalHolds(req.auth!.organizationId) }); }
  catch (error) { next(error); }
});

privacyRouter.post("/legal-holds", authorizeRoles(UserRole.ORG_ADMIN, UserRole.HR_ADMIN), async (req, res, next) => {
  try {
    const input = z.object({ resourceReference: z.string().trim().min(2).max(200).optional(), dataCategory: z.string().trim().min(2).max(80).optional(), reason: z.string().trim().min(12).max(1000) }).parse(req.body);
    sendSuccess(res, { hold: await createLegalHold(req.auth!, input) }, 201);
  } catch (error) { next(error); }
});

privacyRouter.post("/legal-holds/:id/release", authorizeRoles(UserRole.ORG_ADMIN, UserRole.HR_ADMIN), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    sendSuccess(res, { hold: await releaseLegalHold(req.auth!, id) });
  } catch (error) { next(error); }
});
