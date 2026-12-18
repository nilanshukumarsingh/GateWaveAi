import {
  ApprovalStatus,
  ExecutionMode,
  PrivacyActionStatus,
  PrivacyIdentityStatus,
  PrivacyRequestStatus,
  PrivacyRequestType,
  PrivacySubjectCategory,
  RiskLevel,
  UserRole,
  type Prisma,
} from "@prisma/client";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { AuthContext } from "../../types/express.js";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { AppError } from "../../middleware/errorHandler.js";
import { recordAuditLog } from "../audit/audit.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_VERIFICATION_ATTEMPTS = 5;
const VERIFICATION_TTL_MS = 15 * 60 * 1000;
const TRACKING_TTL_MS = 30 * DAY_MS;
const SAFE_CORRECTION_FIELDS = new Set(["phone", "phoneNumber", "address", "email"]);

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase("en-US");
}

function hashJson(value: unknown): string {
  const canonical = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(canonical);
    if (input && typeof input === "object") {
      return Object.fromEntries(Object.entries(input as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, val]) => [key, canonical(val)]));
    }
    return input;
  };
  return digest(JSON.stringify(canonical(value)));
}

function detectStructuredPii(value: unknown, requesterName: string, requesterEmail: string, path = ""): Array<Record<string, unknown>> {
  const findings: Array<Record<string, unknown>> = [];
  const inspect = (text: string, field: string) => {
    const push = (category: string, sensitivity: string, relationship: string, confidence: number) => {
      findings.push({ category, sensitivity, field, confidence, subjectRelationship: relationship, recommendedAction: relationship === "THIRD_PARTY" ? "REDACT_OR_REVIEW" : "INCLUDE_AFTER_APPROVAL" });
    };
    if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
      const matches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
      for (const match of matches) push("EMAIL", "PERSONAL", normalize(match) === normalize(requesterEmail) ? "REQUESTER" : "THIRD_PARTY", 0.99);
    }
    if (/\+?\d[\d ()-]{7,}\d/.test(text)) push("PHONE", "PERSONAL", "UNKNOWN", 0.9);
    const names = text.match(/\b[A-Z][a-z]{1,30}\s+[A-Z][a-z]{1,30}\b/g) ?? [];
    for (const match of names) push("NAME", "PERSONAL", normalize(match) === normalize(requesterName) ? "REQUESTER" : "THIRD_PARTY", 0.86);
    if (/\b(?:EMP|ACM|CUST|CAND)-?[A-Z0-9-]{3,}\b/i.test(text)) push("ACCOUNT_IDENTIFIER", "PERSONAL", "REQUESTER", 0.9);
    if (/salary|bank|invoice|financial|payment/i.test(`${field} ${text}`)) push("FINANCIAL_OR_EMPLOYMENT", "SENSITIVE", "REQUESTER", 0.82);
  };
  if (Array.isArray(value)) {
    value.forEach((entry, index) => findings.push(...detectStructuredPii(entry, requesterName, requesterEmail, `${path}[${index}]`)));
  } else if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) findings.push(...detectStructuredPii(nested, requesterName, requesterEmail, path ? `${path}.${key}` : key));
  } else if (typeof value === "string") inspect(value, path || "value");
  return findings;
}

function requestPublicStatus(request: {
  reference: string;
  requestType: PrivacyRequestType;
  status: PrivacyRequestStatus;
  identityStatus: PrivacyIdentityStatus;
  dueAt: Date;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    reference: request.reference,
    requestType: request.requestType,
    status: request.status,
    identityStatus: request.identityStatus,
    receivedAt: request.createdAt.toISOString(),
    dueAt: request.dueAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
  };
}

async function appendEvent(
  organizationId: string,
  requestId: string,
  action: string,
  actorId: string | null,
  fromStatus?: PrivacyRequestStatus | string,
  toStatus?: PrivacyRequestStatus | string,
  metadata?: Record<string, unknown>
) {
  const metadataJson = metadata as Prisma.InputJsonValue | undefined;
  await prisma.privacyRequestEvent.create({
    data: {
      organizationId,
      requestId,
      action,
      actorId,
      fromStatus: fromStatus ?? null,
      toStatus: toStatus ?? null,
      evidenceHash: metadata ? hashJson(metadata) : null,
      metadata: metadataJson,
    },
  });
  await recordAuditLog({
    organizationId,
    actorId,
    actorType: actorId ? "USER" : "SYSTEM",
    action: `PRIVACY_${action}`,
    entityType: "PrivacyRequest",
    entityId: requestId,
    executionMode: ExecutionMode.SANDBOX,
    metadata: { fromStatus, toStatus, ...(metadata ? { evidenceHash: hashJson(metadata) } : {}) },
  });
}

async function getOwnedRequest(organizationId: string, id: string) {
  const request = await prisma.privacyRequest.findFirst({
    where: { id, organizationId },
    include: {
      assignee: { select: { id: true, fullName: true, role: true } },
      items: { orderBy: { createdAt: "asc" } },
      actions: { include: { item: true, verification: true }, orderBy: { createdAt: "asc" } },
      approvals: {
        include: {
          requestedBy: { select: { fullName: true } },
          approver: { select: { fullName: true, role: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      verifications: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "desc" }, take: 50 },
      exports: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!request) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "Privacy request not found");
  return request;
}

export async function createPublicRequest(input: {
  organizationSlug: string;
  requesterName: string;
  requesterEmail: string;
  subjectCategory: PrivacySubjectCategory;
  requestType: PrivacyRequestType;
  description: string;
  privacyNoticeAccepted: true;
  framework: string;
  correctionField?: string;
  correctionValue?: string;
}) {
  if (input.requestType === "CORRECTION") {
    if (!input.correctionField || !SAFE_CORRECTION_FIELDS.has(input.correctionField) || !input.correctionValue?.trim()) {
      throw new AppError(400, "CORRECTION_DETAILS_REQUIRED", "Choose a supported field and provide its corrected value");
    }
  }
  const organization = await prisma.organization.findUnique({
    where: { slug: input.organizationSlug },
    select: { id: true, name: true, slug: true },
  });
  if (!organization) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "Organization not found");

  const now = new Date();
  const trackingExpiry = new Date(now.getTime() + TRACKING_TTL_MS);
  const id = randomBytes(16).toString("hex");
  const trackingToken = randomBytes(32).toString("base64url");
  const verificationToken = randomBytes(32).toString("base64url");
  const reference = `DSAR-${now.getUTCFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  const request = await prisma.privacyRequest.create({
    data: {
      id,
      organizationId: organization.id,
      reference,
      trackingTokenHash: digest(trackingToken),
      trackingTokenExpiresAt: trackingExpiry,
      requestType: input.requestType,
      status: PrivacyRequestStatus.IDENTITY_VERIFICATION_PENDING,
      identityStatus: PrivacyIdentityStatus.VERIFICATION_PENDING,
      subjectCategory: input.subjectCategory,
      requesterName: input.requesterName.trim(),
      requesterEmail: normalize(input.requesterEmail),
      description: input.description.trim(),
      correctionField: input.correctionField,
      correctionValue: input.correctionValue?.trim(),
      privacyNoticeAccepted: input.privacyNoticeAccepted,
      verificationTokenHash: digest(verificationToken),
      verificationExpiresAt: new Date(now.getTime() + VERIFICATION_TTL_MS),
      verificationSentAt: now,
      dueAt: new Date(now.getTime() + 30 * DAY_MS),
      framework: input.framework,
      executionMode: ExecutionMode.SANDBOX,
    },
  });
  await appendEvent(organization.id, request.id, "REQUEST_SUBMITTED", null, undefined, request.status, {
    requestType: input.requestType,
    subjectCategory: input.subjectCategory,
    emailDomain: input.requesterEmail.split("@")[1]?.toLowerCase() ?? "unknown",
  });

  const response: Record<string, unknown> = {
    reference,
    trackingToken,
    message: "Request received. Verify your email, then a privacy reviewer will confirm your identity before any personal data is disclosed or changed.",
    trackingExpiresAt: trackingExpiry.toISOString(),
    organization: organization.name,
  };
  if (env.NODE_ENV !== "production") {
    response.developmentVerificationUrl = `${env.FRONTEND_URL}/privacy/request?verifyToken=${encodeURIComponent(`${request.id}.${verificationToken}`)}`;
    response.emailAdapter = "DEVELOPMENT_ONLY";
  }
  return response;
}

export async function verifyPublicEmail(token: string) {
  const [requestId, secret] = token.split(".");
  if (!requestId || !secret || secret.length < 32) {
    throw new AppError(400, "INVALID_VERIFICATION_TOKEN", "Verification link is invalid or expired");
  }
  const request = await prisma.privacyRequest.findUnique({ where: { id: requestId } });
  if (!request || request.identityStatus !== PrivacyIdentityStatus.VERIFICATION_PENDING ||
      !request.verificationTokenHash || !request.verificationExpiresAt || request.verificationExpiresAt < new Date() ||
      request.verificationAttempts >= MAX_VERIFICATION_ATTEMPTS || !safeEqual(request.verificationTokenHash, digest(secret))) {
    if (request && request.verificationAttempts < MAX_VERIFICATION_ATTEMPTS) {
      await prisma.privacyRequest.update({ where: { id: request.id }, data: { verificationAttempts: { increment: 1 } } });
    }
    throw new AppError(400, "INVALID_VERIFICATION_TOKEN", "Verification link is invalid or expired");
  }
  const verificationTime = new Date();
  const consumed = await prisma.privacyRequest.updateMany({
    where: {
      id: request.id,
      identityStatus: PrivacyIdentityStatus.VERIFICATION_PENDING,
      verificationTokenHash: request.verificationTokenHash,
      verificationExpiresAt: { gt: verificationTime },
      verificationAttempts: { lt: MAX_VERIFICATION_ATTEMPTS },
    },
    data: {
      identityStatus: PrivacyIdentityStatus.MANUAL_REVIEW,
      verificationTokenHash: null,
      verificationExpiresAt: null,
      verificationAttempts: { increment: 1 },
    },
  });
  if (consumed.count !== 1) {
    throw new AppError(400, "INVALID_VERIFICATION_TOKEN", "Verification link is invalid or expired");
  }
  const updated = await prisma.privacyRequest.findUniqueOrThrow({ where: { id: request.id } });
  await appendEvent(request.organizationId, request.id, "EMAIL_VERIFIED", null, request.status, updated.status, {
    identityStatus: "MANUAL_REVIEW",
  });
  return { message: "Email confirmed. A privacy reviewer must still verify your identity.", status: requestPublicStatus(updated) };
}

export async function trackPublicRequest(reference: string, token: string) {
  const request = await prisma.privacyRequest.findFirst({ where: { reference } });
  if (!request || !request.trackingTokenExpiresAt || request.trackingTokenExpiresAt < new Date() || !safeEqual(request.trackingTokenHash, digest(token))) {
    throw new AppError(404, "REQUEST_NOT_FOUND", "Request not found or tracking credentials are invalid");
  }
  const events = await prisma.privacyRequestEvent.findMany({
    where: { requestId: request.id },
    select: { action: true, fromStatus: true, toStatus: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return { request: requestPublicStatus(request), activity: events };
}

export async function getPrivacyDashboard(organizationId: string) {
  const requests = await prisma.privacyRequest.findMany({
    where: { organizationId },
    select: { status: true, requestType: true, identityStatus: true, dueAt: true, createdAt: true, closedAt: true },
  });
  const now = Date.now();
  const open = requests.filter((r) => !["CLOSED", "REJECTED", "FULFILLED"].includes(r.status));
  const dueSoon = open.filter((r) => r.dueAt.getTime() > now && r.dueAt.getTime() <= now + 7 * DAY_MS).length;
  const overdue = open.filter((r) => r.dueAt.getTime() < now).length;
  const [itemsSearched, blockedActions, verifiedActions, totalActions, policies, holds] = await Promise.all([
    prisma.privacyDiscoveredItem.count({ where: { organizationId } }),
    prisma.privacyAction.count({ where: { organizationId, status: PrivacyActionStatus.BLOCKED_BY_POLICY } }),
    prisma.privacyAction.count({ where: { organizationId, status: PrivacyActionStatus.VERIFIED } }),
    prisma.privacyAction.count({ where: { organizationId } }),
    prisma.privacyRetentionPolicy.count({ where: { organizationId, isActive: true } }),
    prisma.privacyLegalHold.count({ where: { organizationId, active: true } }),
  ]);
  const statuses = Object.values(PrivacyRequestStatus).map((status) => ({
    status,
    count: requests.filter((r) => r.status === status).length,
  })).filter((x) => x.count > 0);
  const types = Object.values(PrivacyRequestType).map((type) => ({
    type,
    count: requests.filter((r) => r.requestType === type).length,
  })).filter((x) => x.count > 0);
  return {
    totals: {
      total: requests.length,
      open: open.length,
      awaitingVerification: requests.filter((r) => r.identityStatus !== "VERIFIED").length,
      awaitingApproval: requests.filter((r) => r.status === "AWAITING_APPROVAL").length,
      dueSoon,
      overdue,
      fulfilled: requests.filter((r) => r.status === "FULFILLED").length,
      partial: requests.filter((r) => r.status === "PARTIALLY_FULFILLED").length,
      itemsSearched,
      policyBlockedActions: blockedActions,
      verifiedExecutionRate: totalActions ? Math.round((verifiedActions / totalActions) * 100) : null,
      activePolicies: policies,
      activeLegalHolds: holds,
    },
    byStatus: statuses,
    byType: types,
    deadlineBuckets: [
      { label: "Overdue", count: overdue },
      { label: "Due in 7 days", count: dueSoon },
      { label: "Later", count: Math.max(0, open.length - overdue - dueSoon) },
    ],
    trendsAvailable: requests.length > 0,
  };
}

export async function listPrivacyRequests(organizationId: string) {
  return prisma.privacyRequest.findMany({
    where: { organizationId },
    select: {
      id: true,
      reference: true,
      requestType: true,
      status: true,
      identityStatus: true,
      subjectCategory: true,
      requesterName: true,
      requesterEmail: true,
      dueAt: true,
      executionMode: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { items: true, actions: true, approvals: true } },
    },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getPrivacyRequest(organizationId: string, id: string) {
  return getOwnedRequest(organizationId, id);
}

export async function assignPrivacyRequest(auth: AuthContext, id: string, assignedToId?: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (assignedToId) {
    const assignee = await prisma.user.findFirst({ where: { id: assignedToId, organizationId: auth.organizationId, isActive: true } });
    if (!assignee) throw new AppError(400, "INVALID_ASSIGNEE", "Choose an active user from your organization");
  }
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { assignedToId: assignedToId ?? null } });
  await appendEvent(auth.organizationId, id, "REQUEST_ASSIGNED", auth.userId, request.status, request.status, { assignedToId: assignedToId ?? null });
  return updated;
}

export async function verifyPrivacyIdentity(auth: AuthContext, id: string, evidence: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (request.identityStatus !== PrivacyIdentityStatus.MANUAL_REVIEW) {
    throw new AppError(409, "EMAIL_CONFIRMATION_REQUIRED", "The requester must confirm the email address before manual identity review");
  }
  if (!evidence.trim() || evidence.trim().length < 12) {
    throw new AppError(400, "VERIFICATION_EVIDENCE_REQUIRED", "Record the verification evidence used for this decision");
  }
  const exactEmployee = await prisma.employee.findFirst({
    where: {
      organizationId: auth.organizationId,
      email: { equals: request.requesterEmail, mode: "insensitive" },
      fullName: { equals: request.requesterName, mode: "insensitive" },
    },
    select: { id: true },
  });
  const exactSandboxIdentity = await prisma.privacySandboxRecord.findFirst({
    where: {
      organizationId: auth.organizationId,
      subjectEmail: { equals: request.requesterEmail, mode: "insensitive" },
      subjectName: { equals: request.requesterName, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (!exactEmployee && !exactSandboxIdentity) {
    throw new AppError(409, "IDENTITY_REQUIRES_MANUAL_MATCH", "No exact verified employee or sandbox identity mapping exists. Confirm an identity mapping before marking this requester verified.");
  }
  const updated = await prisma.privacyRequest.update({
    where: { id },
    data: { identityStatus: PrivacyIdentityStatus.VERIFIED, verifiedAt: new Date(), status: PrivacyRequestStatus.IDENTITY_VERIFIED },
  });
  await appendEvent(auth.organizationId, id, "IDENTITY_VERIFIED", auth.userId, request.status, updated.status, {
    mappingType: exactEmployee ? "EMPLOYEE_EMAIL_AND_NAME" : "DEMO_SANDBOX_EMAIL_AND_NAME",
    evidenceHash: digest(evidence.trim()),
  });
  return getOwnedRequest(auth.organizationId, id);
}

function sourceMode(value: string | null | undefined): ExecutionMode {
  return value === "LIVE" ? ExecutionMode.LIVE : ExecutionMode.SANDBOX;
}

export async function discoverPrivacyData(auth: AuthContext, id: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (request.identityStatus !== PrivacyIdentityStatus.VERIFIED) {
    throw new AppError(403, "IDENTITY_NOT_VERIFIED", "Verify requester identity before searching personal data");
  }
  const statusBefore = request.status;
  await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.DISCOVERY_IN_PROGRESS } });
  const employee = await prisma.employee.findFirst({
    where: { organizationId: auth.organizationId, email: { equals: request.requesterEmail, mode: "insensitive" } },
    include: { department: { select: { name: true } }, accessGrants: { include: { application: { include: { integration: { select: { provider: true, executionMode: true } } } } } }, hardwareAssets: true, licenseAssignments: { include: { subscription: { include: { application: { select: { name: true } } } } } }, },
  });
  const items: Prisma.PrivacyDiscoveredItemCreateManyInput[] = [];
  if (employee) {
    items.push({
      organizationId: auth.organizationId, requestId: id, source: "PostgreSQL HRMS", resourceReference: `employee:${employee.id}`,
      title: "Employee profile", dataCategory: "EMPLOYMENT_INFORMATION", sensitivity: "PERSONAL", confidence: 1,
      matchEvidence: "Exact verified corporate email and full name match", subjectRelationship: "REQUESTER", proposedOperation: "REVIEW_AND_EXPORT",
      capabilityStatus: "LIVE_READ_ONLY", executionMode: ExecutionMode.LIVE,
      metadata: { kind: "EMPLOYEE", employeeId: employee.id, department: employee.department.name, retentionStartAt: employee.createdAt.toISOString() },
      piiFindings: [{ category: "NAME", sensitivity: "PERSONAL", field: "fullName", confidence: 0.99, subjectRelationship: "REQUESTER", recommendedAction: "INCLUDE_AFTER_APPROVAL" }, { category: "EMAIL", sensitivity: "PERSONAL", field: "email", confidence: 0.99, subjectRelationship: "REQUESTER", recommendedAction: "INCLUDE_AFTER_APPROVAL" }, { category: "EMPLOYEE_ID", sensitivity: "PERSONAL", field: "employeeCode", confidence: 0.99, subjectRelationship: "REQUESTER", recommendedAction: "INCLUDE_AFTER_APPROVAL" }],
    });
    for (const grant of employee.accessGrants) {
      items.push({ organizationId: auth.organizationId, requestId: id, source: grant.application.integration?.provider ?? grant.application.name,
        resourceReference: `access:${grant.id}`, title: `${grant.application.name} access`, dataCategory: "ACCOUNT_IDENTIFIER", sensitivity: "PERSONAL",
        confidence: 1, matchEvidence: "Access grant is linked to the verified employee record", subjectRelationship: "REQUESTER", proposedOperation: "MANUAL_REVIEW",
        capabilityStatus: "READ_ONLY_INVENTORY", executionMode: sourceMode(grant.application.integration?.executionMode),
        metadata: { kind: "ACCESS", accessId: grant.id, resourceName: grant.resourceName, permissionLevel: grant.permissionLevel, status: grant.status, retentionStartAt: grant.grantedAt.toISOString() },
        piiFindings: [{ category: "ACCOUNT_IDENTIFIER", sensitivity: "PERSONAL", field: "externalResourceId", confidence: 0.95, subjectRelationship: "REQUESTER", recommendedAction: "INCLUDE_AFTER_APPROVAL" }],
      });
    }
    for (const asset of employee.hardwareAssets) {
      items.push({ organizationId: auth.organizationId, requestId: id, source: "Hardware Inventory", resourceReference: `hardware:${asset.id}`,
        title: asset.name, dataCategory: "ASSET_ASSIGNMENT", sensitivity: "PERSONAL", confidence: 1,
        matchEvidence: "Asset assignment is linked to the verified employee record", subjectRelationship: "REQUESTER", proposedOperation: "MANUAL_REVIEW",
        capabilityStatus: "READ_ONLY_INVENTORY", executionMode: ExecutionMode.LIVE,
        metadata: { kind: "HARDWARE", assetId: asset.id, assetTag: asset.assetTag, status: asset.status, retentionStartAt: asset.assignedAt?.toISOString() ?? employee.createdAt.toISOString() },
        piiFindings: [{ category: "ASSET_ASSIGNMENT", sensitivity: "PERSONAL", field: "assetTag", confidence: 0.95, subjectRelationship: "REQUESTER", recommendedAction: "INCLUDE_AFTER_APPROVAL" }],
      });
    }
    for (const license of employee.licenseAssignments) {
      items.push({ organizationId: auth.organizationId, requestId: id, source: license.subscription.application.name, resourceReference: `license:${license.id}`,
        title: `${license.subscription.planName} license`, dataCategory: "ACCOUNT_IDENTIFIER", sensitivity: "PERSONAL", confidence: 1,
        matchEvidence: "License assignment is linked to the verified employee record", subjectRelationship: "REQUESTER", proposedOperation: "MANUAL_REVIEW",
        capabilityStatus: "READ_ONLY_INVENTORY", executionMode: ExecutionMode.LIVE,
        metadata: { kind: "LICENSE", licenseId: license.id, status: license.status, retentionStartAt: license.assignedAt.toISOString() },
        piiFindings: [{ category: "ACCOUNT_IDENTIFIER", sensitivity: "PERSONAL", field: "employeeLicenseAssignment", confidence: 0.95, subjectRelationship: "REQUESTER", recommendedAction: "INCLUDE_AFTER_APPROVAL" }],
      });
    }
  }
  const sandboxRecords = await prisma.privacySandboxRecord.findMany({
    where: { organizationId: auth.organizationId, subjectEmail: { equals: request.requesterEmail, mode: "insensitive" } },
  });
  for (const record of sandboxRecords) {
    items.push({ organizationId: auth.organizationId, requestId: id, source: record.source, resourceReference: record.resourceReference,
      title: record.title, dataCategory: record.dataCategory, sensitivity: record.sensitivity, confidence: 1,
      matchEvidence: "Exact verified email match in a labeled fictional sandbox dataset", subjectRelationship: "REQUESTER",
      proposedOperation: request.requestType === "ACCESS" || request.requestType === "DATA_PORTABILITY" ? "REVIEW_AND_EXPORT" : "EVALUATE_POLICY",
      capabilityStatus: "SANDBOX", executionMode: ExecutionMode.SANDBOX,
      metadata: { kind: "PRIVACY_SANDBOX", recordId: record.id, retentionStartAt: record.createdAt.toISOString() },
      piiFindings: detectStructuredPii(record.payload, request.requesterName, request.requesterEmail) as Prisma.InputJsonArray,
    });
  }
  await prisma.privacyDiscoveredItem.createMany({ data: items, skipDuplicates: true });
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.DISCOVERY_COMPLETED } });
  await appendEvent(auth.organizationId, id, "DISCOVERY_COMPLETED", auth.userId, statusBefore, updated.status, {
    matchedItems: items.length,
    sourcesSearched: [...new Set(items.map((item) => item.source))],
    coverage: employee ? "EXACT_INTERNAL_IDENTITY_AND_CONFIGURED_SANDBOX_RECORDS" : "CONFIGURED_SANDBOX_RECORDS_ONLY",
    limitation: "This search covers the internal HRMS inventory and listed sandbox records only; it does not establish organization-wide discovery across live external providers.",
  });
  return getOwnedRequest(auth.organizationId, id);
}

export async function classifyPrivacyData(auth: AuthContext, id: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (request.identityStatus !== "VERIFIED" || request.items.length === 0) {
    throw new AppError(409, "DISCOVERY_REQUIRED", "Verify identity and run discovery before classification");
  }
  const findings = request.items.map((item) => ({
    itemId: item.id,
    category: item.dataCategory,
    sensitivity: item.sensitivity,
    confidence: item.confidence,
    subjectRelationship: item.subjectRelationship,
    piiFindings: item.piiFindings ?? [],
    method: "STRUCTURED_SOURCE_METADATA",
    recommendedAction: item.executionMode === "SANDBOX" ? "REVIEW_SANDBOX_CAPABILITY" : "REVIEW_ONLY_LIVE_SOURCE",
  }));
  const nextStatus = request.requestType === "ERASURE" || request.requestType === "CORRECTION"
    ? PrivacyRequestStatus.POLICY_REVIEW
    : PrivacyRequestStatus.REVIEW_REQUIRED;
  await prisma.privacyRequest.update({ where: { id }, data: { status: nextStatus } });
  await appendEvent(auth.organizationId, id, "DATA_CLASSIFIED", auth.userId, request.status, nextStatus, {
    findingCount: findings.length,
    classifier: "DETERMINISTIC_SOURCE_METADATA",
    note: "This classification is a review aid and is not guaranteed to detect every personal data field.",
  });
  return { findings, request: await getOwnedRequest(auth.organizationId, id) };
}

export async function listPrivacyPolicies(organizationId: string) {
  return prisma.privacyRetentionPolicy.findMany({ where: { organizationId }, orderBy: [{ dataCategory: "asc" }, { version: "desc" }] });
}

export async function createPrivacyPolicy(auth: AuthContext, input: {
  name: string; dataCategory: string; jurisdiction: string; retentionDays?: number; legalBasis: string;
  erasureEligible: boolean; anonymizeEligible: boolean; approvalRole: UserRole;
}) {
  const latest = await prisma.privacyRetentionPolicy.findFirst({ where: { organizationId: auth.organizationId, dataCategory: input.dataCategory }, orderBy: { version: "desc" } });
  const policy = await prisma.privacyRetentionPolicy.create({ data: { ...input, organizationId: auth.organizationId, version: (latest?.version ?? 0) + 1, isIllustrative: false } });
  await recordAuditLog({ organizationId: auth.organizationId, actorId: auth.userId, action: "PRIVACY_POLICY_CREATED", entityType: "PrivacyRetentionPolicy", entityId: policy.id, metadata: { dataCategory: policy.dataCategory, version: policy.version } });
  return policy;
}

export async function listLegalHolds(organizationId: string) {
  return prisma.privacyLegalHold.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" } });
}

export async function createLegalHold(auth: AuthContext, input: { resourceReference?: string; dataCategory?: string; reason: string }) {
  if (!input.resourceReference && !input.dataCategory) throw new AppError(400, "HOLD_SCOPE_REQUIRED", "Specify a resource or data category for the hold");
  const hold = await prisma.privacyLegalHold.create({ data: { organizationId: auth.organizationId, createdById: auth.userId, ...input } });
  await recordAuditLog({ organizationId: auth.organizationId, actorId: auth.userId, action: "PRIVACY_LEGAL_HOLD_CREATED", entityType: "PrivacyLegalHold", entityId: hold.id, metadata: { resourceReference: hold.resourceReference, dataCategory: hold.dataCategory } });
  return hold;
}

export async function releaseLegalHold(auth: AuthContext, id: string) {
  const hold = await prisma.privacyLegalHold.findFirst({ where: { id, organizationId: auth.organizationId, active: true } });
  if (!hold) throw new AppError(404, "LEGAL_HOLD_NOT_FOUND", "Active legal hold not found");
  const updated = await prisma.privacyLegalHold.update({ where: { id }, data: { active: false, releasedAt: new Date(), releasedById: auth.userId } });
  await recordAuditLog({ organizationId: auth.organizationId, actorId: auth.userId, action: "PRIVACY_LEGAL_HOLD_RELEASED", entityType: "PrivacyLegalHold", entityId: id, metadata: {} });
  return updated;
}

export async function evaluatePrivacyPolicy(auth: AuthContext, id: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  const policies = await prisma.privacyRetentionPolicy.findMany({ where: { organizationId: auth.organizationId, isActive: true }, orderBy: { version: "desc" } });
  const holds = await prisma.privacyLegalHold.findMany({ where: { organizationId: auth.organizationId, active: true } });
  const decisions = [];
  for (const item of request.items) {
    const policy = policies.find((p) => p.dataCategory === item.dataCategory);
    const hold = holds.find((h) => (h.resourceReference && h.resourceReference === item.resourceReference) || (h.dataCategory && h.dataCategory === item.dataCategory));
    let status = "NO_POLICY";
    if (hold) status = "BLOCKED_BY_LEGAL_HOLD";
    else if (policy) {
      const meta = item.metadata as Record<string, unknown> | null;
      const retentionStart = typeof meta?.retentionStartAt === "string" ? Date.parse(meta.retentionStartAt) : Number.NaN;
      const ageDays = Number.isFinite(retentionStart) ? Math.floor((Date.now() - retentionStart) / DAY_MS) : null;
      status = !policy.erasureEligible
        ? "RETAIN_BY_CONFIGURED_POLICY"
        : policy.retentionDays === null
          ? "ELIGIBLE_SUBJECT_TO_REVIEW"
          : ageDays !== null && ageDays >= policy.retentionDays
            ? "ELIGIBLE_BY_CONFIGURED_POLICY"
            : "REVIEW_RETENTION_START_EVENT";
    }
    await prisma.privacyDiscoveredItem.update({ where: { id: item.id }, data: { retentionStatus: status, metadata: { ...(item.metadata as Record<string, unknown> ?? {}), policyName: policy?.name ?? null, policyVersion: policy?.version ?? null, policyJurisdiction: policy?.jurisdiction ?? null, legalHoldId: hold?.id ?? null, policyIllustrative: policy?.isIllustrative ?? null } } });
    decisions.push({ itemId: item.id, resourceReference: item.resourceReference, dataCategory: item.dataCategory, status, policy: policy ? { name: policy.name, jurisdiction: policy.jurisdiction, version: policy.version, illustrative: policy.isIllustrative, legalBasis: policy.legalBasis } : null, legalHold: hold ? { id: hold.id, reason: hold.reason } : null });
  }
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.POLICY_REVIEW } });
  await appendEvent(auth.organizationId, id, "POLICY_EVALUATED", auth.userId, request.status, updated.status, { decisions: decisions.map(({ itemId, status }) => ({ itemId, status })) });
  return { decisions, request: await getOwnedRequest(auth.organizationId, id) };
}

export async function generatePrivacyPlan(auth: AuthContext, id: string) {
  let request = await getOwnedRequest(auth.organizationId, id);
  if (request.identityStatus !== "VERIFIED" || request.items.length === 0) throw new AppError(409, "DISCOVERY_REQUIRED", "Verified identity and completed discovery are required");
  if (["ERASURE", "CORRECTION"].includes(request.requestType)) {
    if (request.items.some((i) => i.retentionStatus === "NOT_EVALUATED")) {
      await evaluatePrivacyPolicy(auth, id);
      request = await getOwnedRequest(auth.organizationId, id);
    }
  }
  const version = request.planVersion + 1;
  let definitions: Array<{ itemId: string | null; operation: string; reason: string; riskLevel: RiskLevel; status: PrivacyActionStatus; inputPayload?: Prisma.InputJsonObject }> = [];
  if (request.requestType === "ACCESS" || request.requestType === "DATA_PORTABILITY") {
    definitions = [{ itemId: null, operation: "CREATE_SANITIZED_EXPORT", reason: "Prepare an approved, minimized access response from verified inventory records", riskLevel: RiskLevel.MEDIUM, status: PrivacyActionStatus.PENDING }];
  } else if (request.requestType === "ERASURE") {
    const policies = await prisma.privacyRetentionPolicy.findMany({ where: { organizationId: auth.organizationId, isActive: true } });
    const holds = await prisma.privacyLegalHold.findMany({ where: { organizationId: auth.organizationId, active: true } });
    definitions = request.items.map((item) => {
      const policy = policies.find((p) => p.dataCategory === item.dataCategory);
      const hold = holds.find((h) => h.resourceReference === item.resourceReference || h.dataCategory === item.dataCategory);
      const meta = item.metadata as Record<string, unknown> | null;
      if (hold) return { itemId: item.id, operation: "BLOCKED_BY_LEGAL_HOLD", reason: "An active legal hold applies; the action is blocked", riskLevel: RiskLevel.HIGH, status: PrivacyActionStatus.BLOCKED_BY_POLICY };
      if (policy && !policy.erasureEligible) return { itemId: item.id, operation: "RETAIN_BY_CONFIGURED_POLICY", reason: "The active organization policy does not allow erasure for this category", riskLevel: RiskLevel.HIGH, status: PrivacyActionStatus.BLOCKED_BY_POLICY };
      if (policy?.erasureEligible && item.retentionStatus !== "ELIGIBLE_BY_CONFIGURED_POLICY" && item.retentionStatus !== "ELIGIBLE_SUBJECT_TO_REVIEW") return { itemId: item.id, operation: "BLOCKED_RETENTION_REVIEW", reason: "The configured retention period or start event is not satisfied; manual policy review is required", riskLevel: RiskLevel.HIGH, status: PrivacyActionStatus.BLOCKED_BY_POLICY };
      if (item.executionMode === ExecutionMode.SANDBOX && meta?.kind === "PRIVACY_SANDBOX" && policy?.erasureEligible && (item.retentionStatus === "ELIGIBLE_BY_CONFIGURED_POLICY" || item.retentionStatus === "ELIGIBLE_SUBJECT_TO_REVIEW")) {
        return { itemId: item.id, operation: "DELETE_SANDBOX_RECORD", reason: "Delete this specifically identified fictional sandbox record under the configured illustrative retention policy", riskLevel: RiskLevel.HIGH, status: PrivacyActionStatus.PENDING, inputPayload: { recordId: meta.recordId as string, resourceReference: item.resourceReference, policyVersion: policy.version } };
      }
      return { itemId: item.id, operation: policy ? "UNSUPPORTED_LIVE_ERASURE" : "BLOCKED_NO_RETENTION_POLICY", reason: policy ? "This source is read-only or does not support scoped erasure" : "No organization policy authorizes erasure for this category", riskLevel: RiskLevel.HIGH, status: policy ? PrivacyActionStatus.UNSUPPORTED : PrivacyActionStatus.BLOCKED_BY_POLICY };
    });
  } else if (request.requestType === "CORRECTION") {
    const holds = await prisma.privacyLegalHold.findMany({ where: { organizationId: auth.organizationId, active: true } });
    const correctionActions: typeof definitions = [];
    for (const item of request.items) {
      const meta = item.metadata as Record<string, unknown> | null;
      const held = holds.some((h) => h.resourceReference === item.resourceReference || h.dataCategory === item.dataCategory);
      if (held) {
        correctionActions.push({ itemId: item.id, operation: "BLOCKED_BY_LEGAL_HOLD", reason: "An active legal hold applies; review the requested correction manually", riskLevel: RiskLevel.HIGH, status: PrivacyActionStatus.BLOCKED_BY_POLICY });
        continue;
      }
      const record = meta?.recordId ? await prisma.privacySandboxRecord.findFirst({ where: { id: String(meta.recordId), organizationId: auth.organizationId } }) : null;
      const recordPayload = record?.payload as Record<string, unknown> | undefined;
      if (item.executionMode === ExecutionMode.SANDBOX && meta?.kind === "PRIVACY_SANDBOX" && request.correctionField && SAFE_CORRECTION_FIELDS.has(request.correctionField) && request.correctionValue && Object.hasOwn(recordPayload ?? {}, request.correctionField)) {
        correctionActions.push({ itemId: item.id, operation: "CORRECT_SANDBOX_RECORD", reason: `Apply the requester-approved correction to ${request.correctionField} in this fictional sandbox record`, riskLevel: RiskLevel.MEDIUM, status: PrivacyActionStatus.PENDING, inputPayload: { recordId: meta.recordId as string, field: request.correctionField, value: request.correctionValue, resourceReference: item.resourceReference } });
        continue;
      }
      correctionActions.push({ itemId: item.id, operation: "MANUAL_REVIEW", reason: "Correction requires a field-level source mapping and cannot be safely applied to this source", riskLevel: RiskLevel.MEDIUM, status: PrivacyActionStatus.MANUAL_REVIEW });
    }
    definitions = correctionActions;
  } else {
    definitions = [{ itemId: null, operation: "MANUAL_REVIEW", reason: "This request type requires source-specific review before fulfillment", riskLevel: RiskLevel.MEDIUM, status: PrivacyActionStatus.MANUAL_REVIEW }];
  }
  const canonicalPlan = definitions.map((d) => ({ itemId: d.itemId, operation: d.operation, reason: d.reason, riskLevel: d.riskLevel, inputPayload: d.inputPayload ?? null }));
  const planHash = hashJson({ requestId: id, organizationId: auth.organizationId, version, requestType: request.requestType, canonicalPlan });
  const oldStatus = request.status;
  await prisma.$transaction(async (tx) => {
    await tx.privacyApproval.deleteMany({ where: { requestId: id, status: ApprovalStatus.PENDING } });
    await tx.privacyAction.deleteMany({ where: { requestId: id, status: { in: [PrivacyActionStatus.PENDING, PrivacyActionStatus.AWAITING_APPROVAL, PrivacyActionStatus.APPROVED] } } });
    await tx.privacyRequest.update({ where: { id }, data: { planVersion: version, planHash, status: PrivacyRequestStatus.POLICY_REVIEW } });
    for (const [index, def] of definitions.entries()) {
      await tx.privacyAction.create({ data: { organizationId: auth.organizationId, requestId: id, itemId: def.itemId, operation: def.operation, reason: def.reason, riskLevel: def.riskLevel, executionMode: def.operation.includes("SANDBOX") ? ExecutionMode.SANDBOX : request.executionMode, status: def.status, planVersion: version, planHash, idempotencyKey: `${id}:${version}:${index}:${digest(`${def.operation}:${def.itemId ?? "request"}`).slice(0, 16)}`, inputPayload: def.inputPayload } });
    }
  }, { maxWait: 10_000, timeout: 20_000 });
  await appendEvent(auth.organizationId, id, "PLAN_GENERATED", auth.userId, oldStatus, PrivacyRequestStatus.POLICY_REVIEW, { planVersion: version, planHash, actionCount: definitions.length });
  return getOwnedRequest(auth.organizationId, id);
}

export async function submitPrivacyApproval(auth: AuthContext, id: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (!request.planHash || !request.actions.length) throw new AppError(409, "PLAN_REQUIRED", "Generate a fulfillment plan first");
  if (request.identityStatus !== "VERIFIED") throw new AppError(403, "IDENTITY_NOT_VERIFIED", "Verify the requester before approval");
  const existing = request.approvals.filter((a) => a.planHash === request.planHash && a.planVersion === request.planVersion);
  if (existing.some((a) => a.status === ApprovalStatus.REJECTED)) throw new AppError(409, "PLAN_REJECTED", "Regenerate the plan before resubmitting");
  if (existing.length) return request;
  const roles = request.requestType === "CORRECTION" || request.requestType === "ERASURE"
    ? [UserRole.HR_ADMIN, UserRole.IT_ADMIN]
    : [UserRole.HR_ADMIN];
  await prisma.privacyApproval.createMany({ data: roles.map((requiredRole) => ({ organizationId: auth.organizationId, requestId: id, requestedById: auth.userId, requiredRole, planVersion: request.planVersion, planHash: request.planHash! })) });
  await prisma.privacyAction.updateMany({ where: { requestId: id, planVersion: request.planVersion, status: PrivacyActionStatus.PENDING }, data: { status: PrivacyActionStatus.AWAITING_APPROVAL } });
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.AWAITING_APPROVAL } });
  await appendEvent(auth.organizationId, id, "APPROVAL_REQUESTED", auth.userId, request.status, updated.status, { requiredRoles: roles, planVersion: request.planVersion, planHash: request.planHash });
  return getOwnedRequest(auth.organizationId, id);
}

export async function decidePrivacyApproval(auth: AuthContext, approvalId: string, decision: "APPROVED" | "REJECTED", comments: string) {
  const approval = await prisma.privacyApproval.findFirst({ where: { id: approvalId, organizationId: auth.organizationId }, include: { request: true } });
  if (!approval) throw new AppError(404, "PRIVACY_APPROVAL_NOT_FOUND", "Privacy approval not found");
  if (approval.status !== ApprovalStatus.PENDING) throw new AppError(409, "APPROVAL_ALREADY_DECIDED", "This approval has already been decided");
  if (approval.requestedById === auth.userId) throw new AppError(403, "SELF_APPROVAL_FORBIDDEN", "The plan requester cannot approve their own request");
  if (auth.role !== UserRole.ORG_ADMIN && auth.role !== approval.requiredRole) throw new AppError(403, "APPROVAL_ROLE_REQUIRED", `This decision requires ${approval.requiredRole} or an organization administrator`);
  if (approval.planHash !== approval.request.planHash || approval.planVersion !== approval.request.planVersion) throw new AppError(409, "APPROVAL_PLAN_CHANGED", "The plan changed after this approval was requested");
  const updatedApproval = await prisma.privacyApproval.update({ where: { id: approvalId }, data: { status: decision, approverId: auth.userId, comments: comments.trim(), decidedAt: new Date() } });
  if (decision === "REJECTED") {
    await prisma.privacyRequest.update({ where: { id: approval.requestId }, data: { status: PrivacyRequestStatus.REJECTED } });
    await prisma.privacyAction.updateMany({ where: { requestId: approval.requestId, planVersion: approval.planVersion, status: PrivacyActionStatus.AWAITING_APPROVAL }, data: { status: PrivacyActionStatus.PENDING } });
  } else {
    const pending = await prisma.privacyApproval.count({ where: { requestId: approval.requestId, planVersion: approval.planVersion, planHash: approval.planHash, status: ApprovalStatus.PENDING } });
    if (pending === 0) {
      await prisma.privacyRequest.update({ where: { id: approval.requestId }, data: { status: PrivacyRequestStatus.APPROVED } });
      await prisma.privacyAction.updateMany({ where: { requestId: approval.requestId, planVersion: approval.planVersion, status: PrivacyActionStatus.AWAITING_APPROVAL }, data: { status: PrivacyActionStatus.APPROVED } });
    }
  }
  await appendEvent(auth.organizationId, approval.requestId, `APPROVAL_${decision}`, auth.userId, approval.request.status, decision === "REJECTED" ? PrivacyRequestStatus.REJECTED : undefined, { approvalId, role: approval.requiredRole, commentsHash: digest(comments.trim()) });
  return updatedApproval;
}

function redactThirdPartyText(value: string, requesterName: string, requesterEmail: string) {
  const email = requesterEmail.toLowerCase();
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (match) => match.toLowerCase() === email ? match : "[REDACTED EMAIL]")
    .replace(/\+?\d[\d ()-]{7,}\d/g, "[REDACTED PHONE]")
    .replace(/\b[A-Z][a-z]{1,30}\s+[A-Z][a-z]{1,30}\b/g, (match) => normalize(match) === normalize(requesterName) ? match : "[REDACTED NAME]");
}

function sanitizePayload(value: unknown, requesterName: string, requesterEmail: string, key = ""): unknown {
  if (Array.isArray(value)) return value.map((v) => sanitizePayload(v, requesterName, requesterEmail, key));
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value)) {
      if (/third.?party|manager|contact.?person|authorEmail/i.test(childKey)) output[childKey] = "[REDACTED]";
      else output[childKey] = sanitizePayload(child, requesterName, requesterEmail, childKey);
    }
    return output;
  }
  if (typeof value === "string") return redactThirdPartyText(value, requesterName, requesterEmail);
  return value;
}

async function buildAccessPackage(organizationId: string, requestId: string) {
  const request = await prisma.privacyRequest.findFirst({ where: { id: requestId, organizationId }, include: { items: true } });
  if (!request) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "Privacy request not found");
  const subject = { name: request.requesterName, email: request.requesterEmail, category: request.subjectCategory };
  const employee = await prisma.employee.findFirst({ where: { organizationId, email: { equals: request.requesterEmail, mode: "insensitive" } }, include: { department: { select: { name: true } }, accessGrants: { include: { application: { select: { name: true } } } }, hardwareAssets: true, licenseAssignments: { include: { subscription: { include: { application: { select: { name: true } } } } } } } });
  const inventory: Array<Record<string, unknown>> = [];
  if (employee) {
    inventory.push({ source: "PostgreSQL HRMS", category: "Employment information", record: { employeeCode: employee.employeeCode, name: employee.fullName, email: employee.email, designation: employee.designation, department: employee.department.name, lifecycleStatus: employee.lifecycleStatus, joiningDate: employee.joiningDate.toISOString(), exitDate: employee.exitDate?.toISOString() ?? null } });
    for (const grant of employee.accessGrants) inventory.push({ source: grant.application.name, category: "Account identifier", record: { resource: grant.resourceName, permission: grant.permissionLevel, status: grant.status, grantedAt: grant.grantedAt.toISOString() } });
    for (const asset of employee.hardwareAssets) inventory.push({ source: "Hardware Inventory", category: "Asset assignment", record: { asset: asset.name, assetTag: asset.assetTag, type: asset.assetType, status: asset.status } });
    for (const license of employee.licenseAssignments) inventory.push({ source: license.subscription.application.name, category: "Account identifier", record: { plan: license.subscription.planName, status: license.status, assignedAt: license.assignedAt.toISOString() } });
  }
  for (const item of request.items.filter((i) => i.executionMode === ExecutionMode.SANDBOX)) {
    const metadata = item.metadata as Record<string, unknown> | null;
    if (metadata?.recordId && metadata.kind === "PRIVACY_SANDBOX") {
      const record = await prisma.privacySandboxRecord.findFirst({ where: { id: String(metadata.recordId), organizationId } });
      if (record) inventory.push({ source: `${record.source} (fictional sandbox)`, category: record.dataCategory, title: record.title, record: sanitizePayload(record.payload, request.requesterName, request.requesterEmail) });
    }
  }
  return {
    requestReference: request.reference,
    requestType: request.requestType,
    requester: subject,
    generatedAt: new Date().toISOString(),
    executionMode: "SANDBOX",
    dataSources: [...new Set(inventory.map((i) => i.source as string))],
    discoveryCoverage: "This response includes the internal HRMS inventory and configured fictional sandbox records listed above. It is not an organization-wide search of connected live providers.",
    records: inventory,
    limitations: ["Third-party names, email addresses, and phone numbers detected in sandbox text are redacted.", "Live external applications were not searched unless explicitly listed as a source.", "Automated classification and redaction can miss information and require human review."],
  };
}

async function isItemHeld(organizationId: string, resourceReference: string, dataCategory: string) {
  return Boolean(await prisma.privacyLegalHold.findFirst({ where: { organizationId, active: true, OR: [{ resourceReference }, { dataCategory }] } }));
}

export async function executePrivacyPlan(auth: AuthContext, id: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (request.identityStatus !== "VERIFIED" || request.status !== "APPROVED" || !request.planHash) throw new AppError(403, "APPROVAL_REQUIRED", "Verified identity and current plan approvals are required before execution");
  const approvals = request.approvals.filter((a) => a.planVersion === request.planVersion && a.planHash === request.planHash);
  if (approvals.length === 0 || approvals.some((a) => a.status !== ApprovalStatus.APPROVED)) throw new AppError(403, "APPROVALS_INCOMPLETE", "Every required approval must be approved");
  await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.EXECUTING } });
  const currentActions = await prisma.privacyAction.findMany({ where: { requestId: id, planVersion: request.planVersion, planHash: request.planHash } });
  for (const action of currentActions) {
    if (action.status !== PrivacyActionStatus.APPROVED) continue;
    if (action.executionMode !== ExecutionMode.SANDBOX) {
      await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.UNSUPPORTED, errorMessage: "Live writes are disabled; this connector has not been approved for privacy writes" } });
      continue;
    }
    const payload = action.inputPayload as Record<string, unknown> | null;
    const item = action.itemId ? await prisma.privacyDiscoveredItem.findFirst({ where: { id: action.itemId, organizationId: auth.organizationId, requestId: id } }) : null;
    try {
      if (action.operation === "CREATE_SANITIZED_EXPORT") {
        const bundle = await buildAccessPackage(auth.organizationId, id);
        const { generatedAt: _generatedAt, ...stableBundle } = bundle;
        const artifactHash = hashJson(stableBundle);
        const artifact = await prisma.privacyExport.create({ data: { organizationId: auth.organizationId, requestId: id, artifactHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), createdById: auth.userId } });
        await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.SUCCESSFUL, executedAt: new Date(), result: { exportId: artifact.id, artifactHash, expiresAt: artifact.expiresAt.toISOString() } } });
      } else if (action.operation === "DELETE_SANDBOX_RECORD" && item && payload?.recordId) {
        if (await isItemHeld(auth.organizationId, item.resourceReference, item.dataCategory)) {
          await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.BLOCKED_BY_POLICY, errorMessage: "A legal hold was added after approval; action blocked" } });
          continue;
        }
        const policy = await prisma.privacyRetentionPolicy.findFirst({ where: { organizationId: auth.organizationId, dataCategory: item.dataCategory, isActive: true }, orderBy: { version: "desc" } });
        if (!policy?.erasureEligible || item.retentionStatus !== "ELIGIBLE_BY_CONFIGURED_POLICY") {
          await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.BLOCKED_BY_POLICY, errorMessage: "Current retention policy does not authorize deletion" } });
          continue;
        }
        const target = await prisma.privacySandboxRecord.findFirst({ where: { id: String(payload.recordId), organizationId: auth.organizationId, resourceReference: item.resourceReference } });
        if (!target) {
          await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.VERIFIED, verifiedAt: new Date(), result: { verified: "record already absent", mode: "SANDBOX" } } });
        } else {
          await prisma.privacySandboxRecord.delete({ where: { id: target.id } });
          const absenceCheck = await prisma.privacySandboxRecord.findFirst({ where: { id: target.id, organizationId: auth.organizationId } });
          if (absenceCheck) throw new Error("Independent read did not confirm record absence");
          const evidenceHash = hashJson({ resourceReference: item.resourceReference, absent: true, checkedAt: new Date().toISOString() });
          await prisma.privacyVerification.create({ data: { organizationId: auth.organizationId, requestId: id, actionId: action.id, result: "VERIFIED", method: "INDEPENDENT_SANDBOX_READ", evidenceHash, verifiedById: auth.userId, details: { recordAbsent: true } } });
          await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.VERIFIED, executedAt: new Date(), verifiedAt: new Date(), result: { evidenceHash, mode: "SANDBOX", recordAbsent: true } } });
        }
      } else if (action.operation === "CORRECT_SANDBOX_RECORD" && item && payload?.recordId && payload.field && payload.value && SAFE_CORRECTION_FIELDS.has(String(payload.field))) {
        if (await isItemHeld(auth.organizationId, item.resourceReference, item.dataCategory)) {
          await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.BLOCKED_BY_POLICY, errorMessage: "A legal hold was added after approval; action blocked" } });
          continue;
        }
        const record = await prisma.privacySandboxRecord.findFirst({ where: { id: String(payload.recordId), organizationId: auth.organizationId, resourceReference: item.resourceReference } });
        if (!record) throw new Error("Sandbox record no longer exists");
        const original = record.payload as Record<string, unknown>;
        const next = { ...original, [String(payload.field)]: String(payload.value) } as Prisma.InputJsonObject;
        await prisma.privacySandboxRecord.update({ where: { id: record.id }, data: { payload: next, lastOperation: "CORRECTION" } });
        const reread = await prisma.privacySandboxRecord.findFirst({ where: { id: record.id, organizationId: auth.organizationId } });
        const verified = (reread?.payload as Record<string, unknown> | undefined)?.[String(payload.field)] === payload.value;
        if (!verified) throw new Error("Independent read did not confirm corrected value");
        const evidenceHash = hashJson({ resourceReference: item.resourceReference, field: payload.field, valueHash: digest(String(payload.value)), verified });
        await prisma.privacyVerification.create({ data: { organizationId: auth.organizationId, requestId: id, actionId: action.id, result: "VERIFIED", method: "INDEPENDENT_SANDBOX_READ", evidenceHash, verifiedById: auth.userId, details: { field: payload.field, verified } } });
        await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.VERIFIED, executedAt: new Date(), verifiedAt: new Date(), result: { evidenceHash, mode: "SANDBOX", field: payload.field, verified } } });
      } else {
        await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.MANUAL_REVIEW, errorMessage: "No approved sandbox operation is available for this item" } });
      }
    } catch (error) {
      await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.FAILED, errorMessage: error instanceof Error ? error.message : "Action failed" } });
    }
  }
  const finalActions = await prisma.privacyAction.findMany({ where: { requestId: id, planVersion: request.planVersion } });
  const blockedStatuses = new Set<PrivacyActionStatus>([PrivacyActionStatus.BLOCKED_BY_POLICY, PrivacyActionStatus.UNSUPPORTED, PrivacyActionStatus.MANUAL_REVIEW, PrivacyActionStatus.FAILED]);
  const blocked = finalActions.some((a) => blockedStatuses.has(a.status));
  const allVerified = finalActions.every((a) => a.status === PrivacyActionStatus.VERIFIED);
  const nextStatus = allVerified ? PrivacyRequestStatus.FULFILLED : blocked ? PrivacyRequestStatus.PARTIALLY_FULFILLED : PrivacyRequestStatus.VERIFICATION_PENDING;
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { status: nextStatus } });
  await appendEvent(auth.organizationId, id, "EXECUTION_FINISHED", auth.userId, PrivacyRequestStatus.EXECUTING, nextStatus, { actionStatuses: finalActions.map((a) => ({ actionId: a.id, status: a.status })) });
  return getOwnedRequest(auth.organizationId, id);
}

export async function downloadPrivacyExport(auth: AuthContext, exportId: string) {
  const artifact = await prisma.privacyExport.findFirst({ where: { id: exportId, organizationId: auth.organizationId }, include: { request: { include: { approvals: true, actions: true } } } });
  if (!artifact) throw new AppError(404, "EXPORT_NOT_FOUND", "Privacy export not found");
  if (artifact.expiresAt < new Date()) throw new AppError(410, "EXPORT_EXPIRED", "This export expired. Generate a new approved response");
  const request = artifact.request;
  if (request.identityStatus !== PrivacyIdentityStatus.VERIFIED || !request.planHash) throw new AppError(403, "IDENTITY_NOT_VERIFIED", "The request identity is no longer verified");
  const approvals = request.approvals.filter((a) => a.planHash === request.planHash && a.planVersion === request.planVersion);
  if (!approvals.length || approvals.some((a) => a.status !== ApprovalStatus.APPROVED)) throw new AppError(403, "APPROVALS_REQUIRED", "Current plan approvals are required for export access");
  const bundle = await buildAccessPackage(auth.organizationId, request.id);
  const { generatedAt: _generatedAt, ...stableBundle } = bundle;
  if (hashJson(stableBundle) !== artifact.artifactHash) throw new AppError(409, "EXPORT_CONTENT_CHANGED", "Source data changed after export creation. Generate a new plan and obtain approval again");
  const action = request.actions.find((a) => a.operation === "CREATE_SANITIZED_EXPORT" && a.status === PrivacyActionStatus.SUCCESSFUL);
  if (!action) throw new AppError(403, "EXPORT_NOT_READY", "No approved and generated export is available");
  const evidenceHash = hashJson({ artifactHash: artifact.artifactHash, downloadedAt: new Date().toISOString(), viewerId: auth.userId });
  await prisma.privacyVerification.upsert({ where: { actionId: action.id }, create: { organizationId: auth.organizationId, requestId: request.id, actionId: action.id, result: "VERIFIED", method: "SANITIZED_ARTIFACT_HASH_AND_REDACTION_CHECK", evidenceHash, verifiedById: auth.userId, details: { artifactHash: artifact.artifactHash } }, update: { result: "VERIFIED", evidenceHash, verifiedById: auth.userId, createdAt: new Date() } });
  await prisma.privacyAction.update({ where: { id: action.id }, data: { status: PrivacyActionStatus.VERIFIED, verifiedAt: new Date() } });
  await prisma.privacyExport.update({ where: { id: exportId }, data: { downloadedAt: new Date() } });
  const remaining = await prisma.privacyAction.count({ where: { requestId: request.id, planVersion: request.planVersion, status: { not: PrivacyActionStatus.VERIFIED } } });
  const blocked = await prisma.privacyAction.count({ where: { requestId: request.id, planVersion: request.planVersion, status: { in: [PrivacyActionStatus.BLOCKED_BY_POLICY, PrivacyActionStatus.UNSUPPORTED, PrivacyActionStatus.MANUAL_REVIEW, PrivacyActionStatus.FAILED] } } });
  const status = blocked ? PrivacyRequestStatus.PARTIALLY_FULFILLED : remaining ? PrivacyRequestStatus.VERIFICATION_PENDING : PrivacyRequestStatus.FULFILLED;
  await prisma.privacyRequest.update({ where: { id: request.id }, data: { status } });
  await appendEvent(auth.organizationId, request.id, "EXPORT_DOWNLOADED", auth.userId, request.status, status, { exportId, artifactHash: artifact.artifactHash });
  await recordAuditLog({ organizationId: auth.organizationId, actorId: auth.userId, action: "PRIVACY_EXPORT_DOWNLOADED", entityType: "PrivacyExport", entityId: exportId, metadata: { requestId: request.id, artifactHash: artifact.artifactHash } });
  return bundle;
}

export async function getConnectorCapabilities(organizationId: string) {
  const integrations = await prisma.integration.findMany({ where: { organizationId }, select: { provider: true, displayName: true, connectionStatus: true, executionMode: true } });
  return [
    { source: "PostgreSQL HRMS", status: "LIVE", operations: ["DISCOVER", "READ", "VERIFY"], limitation: "Allowlisted employee, access, hardware and license tables only. Privacy writes are not enabled." },
    ...integrations.map((i) => ({ source: i.displayName, provider: i.provider, status: "UNSUPPORTED", integrationMode: i.connectionStatus === "CONNECTED" ? i.executionMode : i.connectionStatus === "SANDBOX_ONLY" ? "SANDBOX" : "NOT_CONFIGURED", operations: [], limitation: "A lifecycle integration is present, but a privacy-specific discovery and write adapter is not implemented for this provider." })),
    { source: "Fictional privacy dataset", status: "SANDBOX", operations: ["DISCOVER", "CORRECTION", "ERASURE", "VERIFY"], limitation: "Synthetic records only; persistent within the application database." },
  ];
}

export async function closePrivacyRequest(auth: AuthContext, id: string, reason: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (!reason.trim() || reason.trim().length < 8) throw new AppError(400, "CLOSURE_REASON_REQUIRED", "Provide a closure summary");
  const closableStatuses = new Set<PrivacyRequestStatus>([PrivacyRequestStatus.FULFILLED, PrivacyRequestStatus.PARTIALLY_FULFILLED, PrivacyRequestStatus.REJECTED]);
  if (!closableStatuses.has(request.status)) {
    throw new AppError(409, "REQUEST_NOT_READY_TO_CLOSE", "Only fulfilled, partially fulfilled, or rejected requests can be closed");
  }
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.CLOSED, closedAt: new Date() } });
  await appendEvent(auth.organizationId, id, "REQUEST_CLOSED", auth.userId, request.status, updated.status, { reasonHash: digest(reason.trim()) });
  return getOwnedRequest(auth.organizationId, id);
}

export async function reopenPrivacyRequest(auth: AuthContext, id: string) {
  const request = await getOwnedRequest(auth.organizationId, id);
  if (request.status !== PrivacyRequestStatus.CLOSED) throw new AppError(409, "REQUEST_NOT_CLOSED", "Only closed requests can be reopened");
  const updated = await prisma.privacyRequest.update({ where: { id }, data: { status: PrivacyRequestStatus.REVIEW_REQUIRED, closedAt: null, planHash: null } });
  await appendEvent(auth.organizationId, id, "REQUEST_REOPENED", auth.userId, request.status, updated.status, {});
  return getOwnedRequest(auth.organizationId, id);
}
