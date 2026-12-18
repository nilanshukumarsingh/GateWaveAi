import type {
  ExecutionMode,
  IntegrationProvider,
  McpToolClassification,
  McpToolExecutionResult,
} from "@gateweave/shared";
import type { z } from "zod";

export interface RegisteredMcpTool<TInput extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  description: string;
  provider: IntegrationProvider;
  classification: McpToolClassification;
  requiresApproval: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  supportedModes: ExecutionMode[];
  inputShape: TInput;
  handler: (args: z.infer<z.ZodObject<TInput>>) => Promise<McpToolExecutionResult>;
}
