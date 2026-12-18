import { ProviderToolError, withTransientRetry } from "../utils/errors.js";

const GITHUB_API_BASE = "https://api.github.com";

export function getGitHubConfig() {
  return {
    token: process.env.GITHUB_TOKEN?.trim() || "",
    owner: process.env.GITHUB_OWNER?.trim() || "",
    repo: process.env.GITHUB_REPO?.trim() || "",
  };
}

export function isGitHubConfigured(): boolean {
  const cfg = getGitHubConfig();
  return Boolean(cfg.token);
}

async function githubFetch<T>(
  path: string,
  options: RequestInit = {},
  isIdempotentRead = true
): Promise<{ status: number; data: T; headers: Headers }> {
  const { token } = getGitHubConfig();
  if (!token) {
    throw new ProviderToolError("NOT_CONFIGURED", "GITHUB_TOKEN is not configured");
  }

  const exec = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(`${GITHUB_API_BASE}${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "GateWeave-AI-MCP",
          ...(options.headers ?? {}),
        },
      });

      if (response.status === 429 || response.status >= 500) {
        throw new ProviderToolError(
          response.status === 429 ? "RATE_LIMITED" : "PROVIDER_SERVER_ERROR",
          `GitHub API responded with status ${response.status}`,
          response.status,
          true
        );
      }

      const text = await response.text();
      const data = text ? (JSON.parse(text) as T) : ({} as T);

      if (!response.ok && response.status !== 404) {
        const message =
          (data as { message?: string })?.message || `GitHub API error (${response.status})`;
        const code =
          response.status === 401
            ? "INVALID_TOKEN"
            : response.status === 403
              ? "INSUFFICIENT_PERMISSIONS"
              : "GITHUB_API_ERROR";
        throw new ProviderToolError(code, message, response.status, false);
      }

      return { status: response.status, data, headers: response.headers };
    } finally {
      clearTimeout(timeout);
    }
  };

  return isIdempotentRead ? withTransientRetry(exec) : exec();
}

export async function testGitHubConnection(owner?: string, repo?: string) {
  const cfg = getGitHubConfig();
  const targetOwner = owner || cfg.owner;
  const targetRepo = repo || cfg.repo;

  const userRes = await githubFetch<{ login: string; type: string }>("/user");
  let repoInfo: { full_name: string; private: boolean; permissions?: Record<string, boolean> } | null =
    null;

  if (targetOwner && targetRepo) {
    const repoRes = await githubFetch<{
      full_name: string;
      private: boolean;
      permissions?: Record<string, boolean>;
    }>(`/repos/${encodeURIComponent(targetOwner)}/${encodeURIComponent(targetRepo)}`);
    if (repoRes.status === 404) {
      throw new ProviderToolError(
        "RESOURCE_NOT_FOUND",
        `Repository ${targetOwner}/${targetRepo} not found or inaccessible`,
        404
      );
    }
    repoInfo = repoRes.data;
  }

  return {
    connected: true,
    authenticatedLogin: userRes.data.login,
    accountType: userRes.data.type,
    repository: repoInfo?.full_name ?? null,
    isPrivate: repoInfo?.private ?? null,
    capabilities: [
      "github_test_connection",
      "github_list_collaborators",
      "github_check_user_access",
      "github_add_collaborator",
      "github_remove_collaborator",
    ],
  };
}

export async function listGitHubCollaborators(owner: string, repository: string) {
  const collaborators: Array<{
    id: number;
    login: string;
    role_name?: string;
    permissions?: Record<string, boolean>;
  }> = [];

  let page = 1;
  while (page <= 10) {
    const res = await githubFetch<
      Array<{
        id: number;
        login: string;
        role_name?: string;
        permissions?: Record<string, boolean>;
      }>
    >(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/collaborators?per_page=100&page=${page}`
    );

    if (res.status === 404) {
      throw new ProviderToolError(
        "RESOURCE_NOT_FOUND",
        `Repository ${owner}/${repository} not found`,
        404
      );
    }

    collaborators.push(...res.data);
    if (res.data.length < 100) break;
    page += 1;
  }

  return collaborators.map((c) => ({
    id: String(c.id),
    username: c.login,
    roleName: c.role_name ?? null,
    permissions: c.permissions ?? {},
  }));
}

export async function checkGitHubUserAccess(owner: string, repository: string, username: string) {
  const res = await githubFetch<{
    permission?: string;
    role_name?: string;
    user?: { login: string };
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/collaborators/${encodeURIComponent(username)}/permission`
  );

  if (res.status === 404) {
    return {
      hasAccess: false,
      permissionLevel: "none",
      checkedAt: new Date().toISOString(),
      providerEvidence: { status: 404, repository: `${owner}/${repository}`, username },
    };
  }

  const perm = res.data.permission ?? "none";
  return {
    hasAccess: perm !== "none",
    permissionLevel: res.data.role_name ?? perm,
    checkedAt: new Date().toISOString(),
    providerEvidence: {
      status: res.status,
      repository: `${owner}/${repository}`,
      username: res.data.user?.login ?? username,
      permission: perm,
    },
  };
}

export async function addGitHubCollaborator(
  owner: string,
  repository: string,
  username: string,
  permission: "pull" | "triage" | "push" | "maintain" | "admin"
) {
  const res = await githubFetch<{ id?: number; html_url?: string }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/collaborators/${encodeURIComponent(username)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ permission }),
    },
    false
  );

  const invitationPending = res.status === 201;
  return {
    repository: `${owner}/${repository}`,
    username,
    requestedPermission: permission,
    invitationPending,
    invitationId: res.data?.id ? String(res.data.id) : null,
    statusNote: invitationPending
      ? "Collaborator invitation sent; access remains pending until user accepts."
      : "Collaborator permission updated.",
  };
}

export async function removeGitHubCollaborator(
  owner: string,
  repository: string,
  username: string
) {
  await githubFetch<Record<string, never>>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/collaborators/${encodeURIComponent(username)}`,
    { method: "DELETE" },
    false
  );

  return {
    repository: `${owner}/${repository}`,
    username,
    removalRequested: true,
    note: "Direct collaborator removal completed; independent verification must check effective repository access (e.g. organization/team inheritance).",
  };
}
