import {
  getRegisteredTool,
  listRegisteredToolMetadata,
} from "@gateweave/mcp-lifecycle-server";
import type { IntegrationProvider, McpToolMetadata } from "@gateweave/shared";
import { mcpClient } from "./client.js";

export async function discoverMcpTools(): Promise<McpToolMetadata[]> {
  const protocolTools = await mcpClient.listTools();
  const metadataByName = new Map(listRegisteredToolMetadata().map((m) => [m.name, m]));

  return protocolTools.map((pt) => {
    const meta = metadataByName.get(pt.name);
    if (meta) {
      return {
        ...meta,
        inputSchema: (pt.inputSchema as Record<string, unknown>) ?? meta.inputSchema,
      };
    }
    return {
      name: pt.name,
      description: pt.description ?? "",
      provider: "GOOGLE_WORKSPACE" as IntegrationProvider,
      classification: "READ",
      requiresApproval: false,
      riskLevel: "LOW",
      supportedModes: ["SANDBOX"],
      inputSchema: pt.inputSchema as Record<string, unknown>,
    };
  });
}

export function getToolDefinition(toolName: string) {
  return getRegisteredTool(toolName);
}

export function listToolsForProvider(provider: IntegrationProvider): McpToolMetadata[] {
  return listRegisteredToolMetadata().filter((tool) => tool.provider === provider);
}
