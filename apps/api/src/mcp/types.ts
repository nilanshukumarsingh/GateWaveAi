import type { McpToolExecutionResult, VerificationResult } from "@gateweave/shared";

export interface ExecuteApprovedActionResult {
  actionId: string;
  finalStatus: "VERIFIED" | "SUCCESSFUL" | "FAILED" | "MANUAL_REVIEW";
  execution: McpToolExecutionResult;
  verification: VerificationResult | null;
}
