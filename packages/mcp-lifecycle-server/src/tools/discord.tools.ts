import { z } from "zod";
import {
  assignDiscordRole,
  getDiscordMemberRoles,
  listDiscordRoles,
  removeDiscordRole,
  sendDiscordNotification,
  testDiscordConnection,
} from "../providers/discord.js";
import type { RegisteredMcpTool } from "../types.js";
import { runLiveTool } from "../utils/responses.js";

export const discordTools: RegisteredMcpTool<any>[] = [
  {
    name: "discord_test_connection",
    description: "Validate Discord bot token and guild access.",
    provider: "DISCORD",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      guildId: z.string().trim().optional(),
    },
    handler: ({ guildId }) =>
      runLiveTool("DISCORD", "discord_test_connection", "Discord connection verified", () =>
        testDiscordConnection(guildId)
      ),
  },
  {
    name: "discord_list_roles",
    description: "List roles in the configured Discord server.",
    provider: "DISCORD",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      guildId: z.string().trim().optional(),
    },
    handler: ({ guildId }) =>
      runLiveTool("DISCORD", "discord_list_roles", "Discord roles retrieved", async () => ({
        roles: await listDiscordRoles(guildId),
      })),
  },
  {
    name: "discord_get_member_roles",
    description: "Fetch current roles for a Discord guild member.",
    provider: "DISCORD",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      userId: z.string().trim().min(1),
      guildId: z.string().trim().optional(),
    },
    handler: ({ userId, guildId }) =>
      runLiveTool("DISCORD", "discord_get_member_roles", "Member roles retrieved", () =>
        getDiscordMemberRoles(userId, guildId)
      ),
  },
  {
    name: "discord_assign_role",
    description: "Assign an approved Discord role to a guild member.",
    provider: "DISCORD",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "MEDIUM",
    supportedModes: ["LIVE"],
    inputShape: {
      userId: z.string().trim().min(1),
      roleId: z.string().trim().min(1),
      guildId: z.string().trim().optional(),
    },
    handler: ({ userId, roleId, guildId }) =>
      runLiveTool("DISCORD", "discord_assign_role", "Discord role assigned", () =>
        assignDiscordRole(userId, roleId, guildId)
      ),
  },
  {
    name: "discord_remove_role",
    description: "Remove an approved Discord role from a guild member.",
    provider: "DISCORD",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "MEDIUM",
    supportedModes: ["LIVE"],
    inputShape: {
      userId: z.string().trim().min(1),
      roleId: z.string().trim().min(1),
      guildId: z.string().trim().optional(),
    },
    handler: ({ userId, roleId, guildId }) =>
      runLiveTool("DISCORD", "discord_remove_role", "Discord role removed", () =>
        removeDiscordRole(userId, roleId, guildId)
      ),
  },
  {
    name: "discord_send_notification",
    description: "Send an approved workflow notification to a Discord channel.",
    provider: "DISCORD",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      channelId: z.string().trim().min(1),
      content: z.string().trim().min(1).max(1900),
    },
    handler: ({ channelId, content }) =>
      runLiveTool("DISCORD", "discord_send_notification", "Discord notification sent", () =>
        sendDiscordNotification(channelId, content)
      ),
  },
];
