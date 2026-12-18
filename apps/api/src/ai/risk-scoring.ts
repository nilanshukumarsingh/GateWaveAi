import type { DigitalFootprintDto } from "@gateweave/shared";

export interface RiskScoreBreakdownItem {
  factor: string;
  points: number;
  evidence: string;
}

export interface DeterministicRiskScoreResult {
  score: number;
  level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  breakdown: RiskScoreBreakdownItem[];
}

/**
 * Transparent deterministic risk scoring framework (0-100).
 * Gemini explains and prioritizes these findings without inventing underlying evidence.
 */
export function calculateDeterministicRiskScore(
  footprint: DigitalFootprintDto
): DeterministicRiskScoreResult {
  const breakdown: RiskScoreBreakdownItem[] = [];
  let total = 0;

  const criticalGrants = footprint.applicationAccess.filter(
    (g) => g.accessStatus === "ACTIVE" && g.riskLevel === "CRITICAL"
  );
  if (criticalGrants.length > 0) {
    const pts = Math.min(35, criticalGrants.length * 20);
    total += pts;
    breakdown.push({
      factor: "Critical-Risk Active Access Grants",
      points: pts,
      evidence: `${criticalGrants.length} active CRITICAL grant(s): ${criticalGrants.map((g) => g.resourceName).join(", ")}`,
    });
  }

  const highGrants = footprint.applicationAccess.filter(
    (g) => g.accessStatus === "ACTIVE" && g.riskLevel === "HIGH"
  );
  if (highGrants.length > 0) {
    const pts = Math.min(25, highGrants.length * 12);
    total += pts;
    breakdown.push({
      factor: "High-Risk Active Access Grants",
      points: pts,
      evidence: `${highGrants.length} active HIGH-risk grant(s): ${highGrants.map((g) => g.resourceName).join(", ")}`,
    });
  }

  const ownerDocs = footprint.applicationAccess.filter(
    (g) => g.accessStatus === "ACTIVE" && g.permissionLevel.toUpperCase() === "OWNER"
  );
  if (ownerDocs.length > 0) {
    const pts = Math.min(15, ownerDocs.length * 15);
    total += pts;
    breakdown.push({
      factor: "Document Ownership Transfer Required",
      points: pts,
      evidence: `Owner of ${ownerDocs.map((d) => d.resourceName).join(", ")}`,
    });
  }

  if (footprint.summary.assignedHardware > 0) {
    const pts = Math.min(15, footprint.summary.assignedHardware * 10);
    total += pts;
    breakdown.push({
      factor: "Unreturned Company Hardware",
      points: pts,
      evidence: `${footprint.summary.assignedHardware} assigned hardware asset(s)`,
    });
  }

  if (footprint.summary.activeSoftwareLicenses > 0) {
    const pts = Math.min(10, footprint.summary.activeSoftwareLicenses * 5);
    total += pts;
    breakdown.push({
      factor: "Reclaimable Paid Software Licenses",
      points: pts,
      evidence: `${footprint.summary.activeSoftwareLicenses} active paid license(s)`,
    });
  }

  const score = Math.min(100, total);
  const level: DeterministicRiskScoreResult["level"] =
    score >= 75 ? "CRITICAL" : score >= 50 ? "HIGH" : score >= 25 ? "MEDIUM" : "LOW";

  return { score, level, breakdown };
}
