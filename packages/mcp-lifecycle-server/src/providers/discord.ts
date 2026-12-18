import { ProviderToolError, withTransientRetry } from "../utils/errors.js";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export function getDiscordConfig() {
  return {
    botToken: process.env.DISCORD_BOT_TOKEN?.trim() || "",
    guildId: process.env.DISCORD_GUILD_ID?.trim() || "",
  };
}

export function isDiscordConfigured(): boolean {
  const cfg = getDiscordConfig();
  return Boolean(cfg.botToken && cfg.guildId);
}

async function discordFetch<T>(
  path: string,
  options: RequestInit = {},
  isIdempotentRead = true
): Promise<T> {
  const { botToken } = getDiscordConfig();
  if (!botToken) {
    throw new ProviderToolError("NOT_CONFIGURED", "DISCORD_BOT_TOKEN is not configured");
  }

  const exec = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(`${DISCORD_API_BASE}${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          Authorization: `Bot ${botToken}`,
          "Content-Type": "application/json",
          ...(options.headers ?? {}),
        },
      });

      if (response.status === 429 || response.status >= 500) {
        throw new ProviderToolError(
          response.status === 429 ? "RATE_LIMITED" : "PROVIDER_SERVER_ERROR",
          `Discord API responded with ${response.status}`,
          response.status,
          true
        );
      }

      const text = await response.text();
      const data = text ? (JSON.parse(text) as T) : ({} as T);

      if (!response.ok) {
        const message =
          (data as { message?: string })?.message || `Discord API error (${response.status})`;
        const code =
          response.status === 401
            ? "INVALID_TOKEN"
            : response.status === 403
              ? "INSUFFICIENT_PERMISSIONS"
              : response.status === 404
                ? "RESOURCE_NOT_FOUND"
                : "DISCORD_API_ERROR";
        throw new ProviderToolError(code, message, response.status, false);
      }

      return data;
    } finally {
      clearTimeout(timeout);
    }
  };

  return isIdempotentRead ? withTransientRetry(exec) : exec();
}

export async function testDiscordConnection(guildId?: string) {
  const cfg = getDiscordConfig();
  const targetGuildId = guildId || cfg.guildId;
  if (!targetGuildId) {
    throw new ProviderToolError("NOT_CONFIGURED", "DISCORD_GUILD_ID is not configured");
  }

  const [botUser, guild] = await Promise.all([
    discordFetch<{ id: string; username: string }>("/users/@me"),
    discordFetch<{ id: string; name: string }>(`/guilds/${encodeURIComponent(targetGuildId)}`),
  ]);

  return {
    connected: true,
    botUsername: botUser.username,
    guildId: guild.id,
    guildName: guild.name,
    capabilities: [
      "discord_test_connection",
      "discord_list_roles",
      "discord_get_member_roles",
      "discord_assign_role",
      "discord_remove_role",
      "discord_send_notification",
    ],
  };
}

export async function listDiscordRoles(guildId?: string) {
  const targetGuildId = guildId || getDiscordConfig().guildId;
  if (!targetGuildId) {
    throw new ProviderToolError("NOT_CONFIGURED", "DISCORD_GUILD_ID is not configured");
  }
  const roles = await discordFetch<Array<{ id: string; name: string; position: number; managed: boolean }>>(
    `/guilds/${encodeURIComponent(targetGuildId)}/roles`
  );
  return roles.map((r) => ({
    id: r.id,
    name: r.name,
    position: r.position,
    managed: r.managed,
  }));
}

export async function getDiscordMemberRoles(userId: string, guildId?: string) {
  const targetGuildId = guildId || getDiscordConfig().guildId;
  if (!targetGuildId) {
    throw new ProviderToolError("NOT_CONFIGURED", "DISCORD_GUILD_ID is not configured");
  }
  const member = await discordFetch<{
    roles: string[];
    user: { id: string; username: string };
  }>(`/guilds/${encodeURIComponent(targetGuildId)}/members/${encodeURIComponent(userId)}`);
  return {
    userId: member.user.id,
    username: member.user.username,
    roleIds: member.roles,
    checkedAt: new Date().toISOString(),
  };
}

export async function assignDiscordRole(userId: string, roleId: string, guildId?: string) {
  const targetGuildId = guildId || getDiscordConfig().guildId;
  if (!targetGuildId) {
    throw new ProviderToolError("NOT_CONFIGURED", "DISCORD_GUILD_ID is not configured");
  }
  await discordFetch<Record<string, never>>(
    `/guilds/${encodeURIComponent(targetGuildId)}/members/${encodeURIComponent(userId)}/roles/${encodeURIComponent(roleId)}`,
    { method: "PUT" },
    false
  );
  return { guildId: targetGuildId, userId, roleId, action: "ROLE_ASSIGNED" };
}

export async function removeDiscordRole(userId: string, roleId: string, guildId?: string) {
  const targetGuildId = guildId || getDiscordConfig().guildId;
  if (!targetGuildId) {
    throw new ProviderToolError("NOT_CONFIGURED", "DISCORD_GUILD_ID is not configured");
  }
  await discordFetch<Record<string, never>>(
    `/guilds/${encodeURIComponent(targetGuildId)}/members/${encodeURIComponent(userId)}/roles/${encodeURIComponent(roleId)}`,
    { method: "DELETE" },
    false
  );
  return { guildId: targetGuildId, userId, roleId, action: "ROLE_REMOVED" };
}

export async function sendDiscordNotification(channelId: string, content: string) {
  const msg = await discordFetch<{ id: string; channel_id: string; timestamp: string }>(
    `/channels/${encodeURIComponent(channelId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
    false
  );
  return { messageId: msg.id, channelId: msg.channel_id, sentAt: msg.timestamp };
}
