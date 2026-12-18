import type { McpToolMetadata } from "@gateweave/shared";
import { discordTools } from "./tools/discord.tools.js";
import { docsTools } from "./tools/docs.tools.js";
import { driveTools } from "./tools/drive.tools.js";
import { githubTools } from "./tools/github.tools.js";
import { sandboxTools } from "./tools/sandbox.tools.js";
import type { RegisteredMcpTool } from "./types.js";

export const ALL_MCP_TOOLS: RegisteredMcpTool<any>[] = [
  ...githubTools,
  ...driveTools,
  ...docsTools,
  ...discordTools,
  ...sandboxTools,
];

const TOOL_MAP = new Map<string, RegisteredMcpTool<any>>(
  ALL_MCP_TOOLS.map((tool) => [tool.name, tool])
);

export function getRegisteredTool(name: string): RegisteredMcpTool<any> | undefined {
  return TOOL_MAP.get(name);
}

export function listRegisteredToolMetadata(): McpToolMetadata[] {
  return ALL_MCP_TOOLS.map((tool) => {
    const inputProperties: Record<string, string> = {};
    for (const [key, schema] of Object.entries(tool.inputShape)) {
      const zodSchema = schema as { isOptional?: () => boolean; _def?: { typeName?: string } };
      const optional = typeof zodSchema.isOptional === "function" && zodSchema.isOptional();
      inputProperties[key] = optional ? "optional" : "required";
    }

    return {
      name: tool.name,
      description: tool.description,
      provider: tool.provider,
      classification: tool.classification,
      requiresApproval: tool.requiresApproval,
      riskLevel: tool.riskLevel,
      supportedModes: tool.supportedModes,
      inputSchema: inputProperties,
    };
  });
}
