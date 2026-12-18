import type { McpToolExecutionResult } from "@gateweave/shared";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AppError } from "../middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MCP_SERVER_ENTRY = path.resolve(
  __dirname,
  "../../../../packages/mcp-lifecycle-server/dist/server.js"
);

class GateWeaveMcpClient {
  private client: Client | null = null;
  private connectPromise: Promise<Client> | null = null;

  private async ensureConnected(): Promise<Client> {
    if (this.client) return this.client;
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = (async () => {
      const envCopy: Record<string, string> = {};
      for (const [key, value] of Object.entries(process.env)) {
        if (typeof value === "string") {
          envCopy[key] = value;
        }
      }

      const transport = new StdioClientTransport({
        command: process.execPath,
        args: [MCP_SERVER_ENTRY],
        env: envCopy,
      });

      const client = new Client({
        name: "gateweave-api-host",
        version: "0.1.0",
      });

      await client.connect(transport);
      this.client = client;
      return client;
    })();

    try {
      return await this.connectPromise;
    } catch (error) {
      this.connectPromise = null;
      this.client = null;
      throw error;
    }
  }

  async listTools() {
    const client = await this.ensureConnected();
    const response = await client.listTools();
    return response.tools;
  }

  async callTool(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<McpToolExecutionResult> {
    const client = await this.ensureConnected();
    const response = await client.callTool({
      name: toolName,
      arguments: args,
    });

    const contentList = Array.isArray(response.content) ? response.content : [];
    const firstText = contentList.find(
      (item): item is { type: "text"; text: string } =>
        typeof item === "object" &&
        item !== null &&
        "type" in item &&
        item.type === "text" &&
        "text" in item &&
        typeof item.text === "string"
    );

    if (!firstText) {
      throw new AppError(502, "MCP_INVALID_RESPONSE", `MCP tool ${toolName} returned no text payload`);
    }

    try {
      return JSON.parse(firstText.text) as McpToolExecutionResult;
    } catch {
      throw new AppError(
        502,
        "MCP_PARSE_ERROR",
        `MCP tool ${toolName} returned non-JSON payload: ${firstText.text}`
      );
    }
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close().catch(() => undefined);
      this.client = null;
      this.connectPromise = null;
    }
  }
}

export const mcpClient = new GateWeaveMcpClient();
