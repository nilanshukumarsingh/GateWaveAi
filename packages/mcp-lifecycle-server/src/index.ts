import type { ExecutionMode, IntegrationProvider } from "@gateweave/shared";

export interface McpToolDefinition {
  name: string;
  provider: IntegrationProvider;
  executionMode: ExecutionMode;
  description: string;
}

/**
 * Placeholder registry for Phase 1.
 * Concrete MCP SDK server tools (GitHub, Google Drive, Google Docs, Discord, Sandbox)
 * will be implemented in the MCP integration phase.
 */
export const REGISTERED_MCP_TOOLS: McpToolDefinition[] = [];
