-- AlterTable
ALTER TABLE "PrivacyRequest" ADD COLUMN     "trackingTokenExpiresAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PrivacyDiscoveredItem" ADD COLUMN     "piiFindings" JSONB;
