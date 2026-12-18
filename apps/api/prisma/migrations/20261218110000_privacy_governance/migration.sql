-- CreateEnum
CREATE TYPE "PrivacyRequestType" AS ENUM ('ACCESS', 'CORRECTION', 'ERASURE', 'CONSENT_WITHDRAWAL', 'DATA_PORTABILITY', 'PROCESSING_RESTRICTION', 'GRIEVANCE');

-- CreateEnum
CREATE TYPE "PrivacyRequestStatus" AS ENUM ('SUBMITTED', 'IDENTITY_VERIFICATION_PENDING', 'IDENTITY_VERIFIED', 'DISCOVERY_PENDING', 'DISCOVERY_IN_PROGRESS', 'DISCOVERY_COMPLETED', 'CLASSIFICATION_IN_PROGRESS', 'REVIEW_REQUIRED', 'POLICY_REVIEW', 'AWAITING_APPROVAL', 'APPROVED', 'EXECUTING', 'VERIFICATION_PENDING', 'PARTIALLY_FULFILLED', 'FULFILLED', 'REJECTED', 'FAILED', 'CLOSED');

-- CreateEnum
CREATE TYPE "PrivacyIdentityStatus" AS ENUM ('UNVERIFIED', 'VERIFICATION_PENDING', 'VERIFIED', 'MANUAL_REVIEW', 'VERIFICATION_FAILED');

-- CreateEnum
CREATE TYPE "PrivacySubjectCategory" AS ENUM ('EMPLOYEE', 'FORMER_EMPLOYEE', 'CANDIDATE', 'CUSTOMER', 'CONTRACTOR', 'VENDOR');

-- CreateEnum
CREATE TYPE "PrivacyActionStatus" AS ENUM ('PENDING', 'AWAITING_APPROVAL', 'APPROVED', 'EXECUTING', 'SUCCESSFUL', 'VERIFIED', 'FAILED', 'MANUAL_REVIEW', 'BLOCKED_BY_POLICY', 'UNSUPPORTED');

-- CreateTable
CREATE TABLE "PrivacyRequest" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "trackingTokenHash" TEXT NOT NULL,
    "requestType" "PrivacyRequestType" NOT NULL,
    "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "identityStatus" "PrivacyIdentityStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "subjectCategory" "PrivacySubjectCategory" NOT NULL,
    "requesterName" TEXT NOT NULL,
    "requesterEmail" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "correctionField" TEXT,
    "correctionValue" TEXT,
    "privacyNoticeAccepted" BOOLEAN NOT NULL DEFAULT false,
    "verificationTokenHash" TEXT,
    "verificationExpiresAt" TIMESTAMP(3),
    "verificationSentAt" TIMESTAMP(3),
    "verificationAttempts" INTEGER NOT NULL DEFAULT 0,
    "verifiedAt" TIMESTAMP(3),
    "assignedToId" TEXT,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "framework" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
    "executionMode" "ExecutionMode" NOT NULL DEFAULT 'SANDBOX',
    "planVersion" INTEGER NOT NULL DEFAULT 0,
    "planHash" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivacyRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyRequestEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "result" TEXT NOT NULL DEFAULT 'SUCCESS',
    "evidenceHash" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivacyRequestEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyDiscoveredItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "resourceReference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dataCategory" TEXT NOT NULL,
    "sensitivity" TEXT NOT NULL DEFAULT 'PERSONAL',
    "matchEvidence" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "subjectRelationship" TEXT NOT NULL DEFAULT 'REQUESTER',
    "proposedOperation" TEXT NOT NULL,
    "retentionStatus" TEXT NOT NULL DEFAULT 'NOT_EVALUATED',
    "capabilityStatus" TEXT NOT NULL DEFAULT 'SANDBOX',
    "executionMode" "ExecutionMode" NOT NULL DEFAULT 'SANDBOX',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivacyDiscoveredItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyAction" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "itemId" TEXT,
    "operation" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "riskLevel" "RiskLevel" NOT NULL DEFAULT 'MEDIUM',
    "executionMode" "ExecutionMode" NOT NULL DEFAULT 'SANDBOX',
    "status" "PrivacyActionStatus" NOT NULL DEFAULT 'PENDING',
    "planVersion" INTEGER NOT NULL,
    "planHash" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "inputPayload" JSONB,
    "result" JSONB,
    "errorMessage" TEXT,
    "executedAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivacyAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyApproval" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "approverId" TEXT,
    "requiredRole" "UserRole" NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "planVersion" INTEGER NOT NULL,
    "planHash" TEXT NOT NULL,
    "comments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "PrivacyApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyVerification" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "actionId" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "evidenceHash" TEXT NOT NULL,
    "details" JSONB,
    "verifiedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivacyVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyExport" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "artifactHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT NOT NULL,
    "downloadedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivacyExport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyRetentionPolicy" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dataCategory" TEXT NOT NULL,
    "jurisdiction" TEXT NOT NULL DEFAULT 'ILLUSTRATIVE',
    "retentionDays" INTEGER,
    "legalBasis" TEXT NOT NULL,
    "erasureEligible" BOOLEAN NOT NULL DEFAULT false,
    "anonymizeEligible" BOOLEAN NOT NULL DEFAULT false,
    "approvalRole" "UserRole" NOT NULL DEFAULT 'HR_ADMIN',
    "version" INTEGER NOT NULL DEFAULT 1,
    "isIllustrative" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivacyRetentionPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyLegalHold" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "resourceReference" TEXT,
    "dataCategory" TEXT,
    "reason" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "releasedById" TEXT,
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivacyLegalHold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacySandboxRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL,
    "subjectEmail" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "resourceReference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dataCategory" TEXT NOT NULL,
    "sensitivity" TEXT NOT NULL DEFAULT 'PERSONAL',
    "payload" JSONB NOT NULL,
    "lastOperation" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivacySandboxRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrivacyRequest_organizationId_status_dueAt_idx" ON "PrivacyRequest"("organizationId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "PrivacyRequest_organizationId_requesterEmail_idx" ON "PrivacyRequest"("organizationId", "requesterEmail");

-- CreateIndex
CREATE INDEX "PrivacyRequest_assignedToId_status_idx" ON "PrivacyRequest"("assignedToId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacyRequest_organizationId_reference_key" ON "PrivacyRequest"("organizationId", "reference");

-- CreateIndex
CREATE INDEX "PrivacyRequestEvent_organizationId_createdAt_idx" ON "PrivacyRequestEvent"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "PrivacyRequestEvent_requestId_createdAt_idx" ON "PrivacyRequestEvent"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "PrivacyDiscoveredItem_organizationId_dataCategory_idx" ON "PrivacyDiscoveredItem"("organizationId", "dataCategory");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacyDiscoveredItem_requestId_source_resourceReference_key" ON "PrivacyDiscoveredItem"("requestId", "source", "resourceReference");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacyAction_idempotencyKey_key" ON "PrivacyAction"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PrivacyAction_organizationId_status_idx" ON "PrivacyAction"("organizationId", "status");

-- CreateIndex
CREATE INDEX "PrivacyAction_requestId_planVersion_idx" ON "PrivacyAction"("requestId", "planVersion");

-- CreateIndex
CREATE INDEX "PrivacyApproval_organizationId_status_requiredRole_idx" ON "PrivacyApproval"("organizationId", "status", "requiredRole");

-- CreateIndex
CREATE INDEX "PrivacyApproval_requestId_planVersion_idx" ON "PrivacyApproval"("requestId", "planVersion");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacyVerification_actionId_key" ON "PrivacyVerification"("actionId");

-- CreateIndex
CREATE INDEX "PrivacyVerification_organizationId_createdAt_idx" ON "PrivacyVerification"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "PrivacyVerification_requestId_result_idx" ON "PrivacyVerification"("requestId", "result");

-- CreateIndex
CREATE INDEX "PrivacyExport_organizationId_expiresAt_idx" ON "PrivacyExport"("organizationId", "expiresAt");

-- CreateIndex
CREATE INDEX "PrivacyRetentionPolicy_organizationId_isActive_idx" ON "PrivacyRetentionPolicy"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacyRetentionPolicy_organizationId_dataCategory_version_key" ON "PrivacyRetentionPolicy"("organizationId", "dataCategory", "version");

-- CreateIndex
CREATE INDEX "PrivacyLegalHold_organizationId_active_idx" ON "PrivacyLegalHold"("organizationId", "active");

-- CreateIndex
CREATE INDEX "PrivacyLegalHold_organizationId_resourceReference_idx" ON "PrivacyLegalHold"("organizationId", "resourceReference");

-- CreateIndex
CREATE INDEX "PrivacySandboxRecord_organizationId_subjectEmail_idx" ON "PrivacySandboxRecord"("organizationId", "subjectEmail");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacySandboxRecord_organizationId_source_resourceReferenc_key" ON "PrivacySandboxRecord"("organizationId", "source", "resourceReference");

-- AddForeignKey
ALTER TABLE "PrivacyRequest" ADD CONSTRAINT "PrivacyRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyRequest" ADD CONSTRAINT "PrivacyRequest_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyRequestEvent" ADD CONSTRAINT "PrivacyRequestEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyRequestEvent" ADD CONSTRAINT "PrivacyRequestEvent_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrivacyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyDiscoveredItem" ADD CONSTRAINT "PrivacyDiscoveredItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyDiscoveredItem" ADD CONSTRAINT "PrivacyDiscoveredItem_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrivacyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyAction" ADD CONSTRAINT "PrivacyAction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyAction" ADD CONSTRAINT "PrivacyAction_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrivacyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyAction" ADD CONSTRAINT "PrivacyAction_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PrivacyDiscoveredItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyApproval" ADD CONSTRAINT "PrivacyApproval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyApproval" ADD CONSTRAINT "PrivacyApproval_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrivacyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyApproval" ADD CONSTRAINT "PrivacyApproval_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyApproval" ADD CONSTRAINT "PrivacyApproval_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyVerification" ADD CONSTRAINT "PrivacyVerification_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyVerification" ADD CONSTRAINT "PrivacyVerification_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrivacyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyVerification" ADD CONSTRAINT "PrivacyVerification_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "PrivacyAction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyExport" ADD CONSTRAINT "PrivacyExport_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyExport" ADD CONSTRAINT "PrivacyExport_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrivacyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyRetentionPolicy" ADD CONSTRAINT "PrivacyRetentionPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacyLegalHold" ADD CONSTRAINT "PrivacyLegalHold_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivacySandboxRecord" ADD CONSTRAINT "PrivacySandboxRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
