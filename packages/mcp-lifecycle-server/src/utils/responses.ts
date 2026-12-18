import type {
  ExecutionMode,
  IntegrationProvider,
  McpToolExecutionResult,
} from "@gateweave/shared";
import { ProviderToolError } from "./errors.js";

export function buildToolResult<T = Record<string, unknown>>(params: {
  success: boolean;
  provider: IntegrationProvider;
  toolName: string;
  executionMode: ExecutionMode;
  status: McpToolExecutionResult["status"];
  message: string;
  data: T;
  errorCode?: string;
}): McpToolExecutionResult<T> {
  return {
    ...params,
    executedAt: new Date().toISOString(),
  };
}

export async function runLiveTool<T extends Record<string, unknown>>(
  provider: IntegrationProvider,
  toolName: string,
  successMessage: string,
  fn: () => Promise<T>
): Promise<McpToolExecutionResult<T | Record<string, never>>> {
  try {
    const data = await fn();
    return buildToolResult({
      success: true,
      provider,
      toolName,
      executionMode: "LIVE",
      status: "SUCCESSFUL",
      message: successMessage,
      data,
    });
  } catch (error) {
    if (error instanceof ProviderToolError) {
      return buildToolResult({
        success: false,
        provider,
        toolName,
        executionMode: "LIVE",
        status: error.errorCode === "NOT_CONFIGURED" ? "NOT_CONFIGURED" : "FAILED",
        message: error.message,
        data: {},
        errorCode: error.errorCode,
      });
    }

    return buildToolResult({
      success: false,
      provider,
      toolName,
      executionMode: "LIVE",
      status: "FAILED",
      message: error instanceof Error ? error.message : "Unknown provider error",
      data: {},
      errorCode: "PROVIDER_ERROR",
    });
  }
}

export function toMcpContent<T>(result: McpToolExecutionResult<T>) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(result),
      },
    ],
    isError: !result.success && result.status === "FAILED",
  };
}
