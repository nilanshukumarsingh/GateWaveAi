import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ALL_MCP_TOOLS } from "./registry.js";
import { toMcpContent } from "./utils/responses.js";

export function createLifecycleMcpServer(): McpServer {
  const server = new McpServer({
    name: "gateweave-mcp-lifecycle-server",
    version: "0.1.0",
  });

  for (const tool of ALL_MCP_TOOLS) {
    server.tool(tool.name, tool.description, tool.inputShape, async (args: Record<string, unknown>) => {
      const result = await tool.handler(args);
      return toMcpContent(result);
    });
  }

  return server;
}

export async function startStdioMcpServer(): Promise<void> {
  const server = createLifecycleMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

// Run stdio server when executed directly as a child process
const isEntrypoint =
  typeof process !== "undefined" &&
  process.argv[1] &&
  (process.argv[1].endsWith("server.js") || process.argv[1].endsWith("server.ts"));

if (isEntrypoint) {
  startStdioMcpServer().catch((err) => {
    console.error("Failed to start GateWeave MCP lifecycle server:", err);
    process.exit(1);
  });
}
