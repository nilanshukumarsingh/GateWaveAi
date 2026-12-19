CREATE TABLE "OrganizationGovernanceSettings" (
    "organizationId" TEXT NOT NULL,
    "defaultGrantDurationHours" INTEGER NOT NULL DEFAULT 168,
    "maxTemporaryGrantDays" INTEGER NOT NULL DEFAULT 90,
    "highRiskMaxDurationHours" INTEGER NOT NULL DEFAULT 8,
    "approvalWindowDays" INTEGER NOT NULL DEFAULT 30,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrganizationGovernanceSettings_pkey" PRIMARY KEY ("organizationId")
);

ALTER TABLE "OrganizationGovernanceSettings"
ADD CONSTRAINT "OrganizationGovernanceSettings_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
