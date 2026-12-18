import { z } from "zod";
import {
  addGitHubCollaborator,
  checkGitHubUserAccess,
  listGitHubCollaborators,
  removeGitHubCollaborator,
  testGitHubConnection,
} from "../providers/github.js";
import type { RegisteredMcpTool } from "../types.js";
import { runLiveTool } from "../utils/responses.js";

export const githubTools: RegisteredMcpTool<any>[] = [
  {
    name: "github_test_connection",
    description: "Validate GitHub credentials and test repository accessibility.",
    provider: "GITHUB",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      owner: z.string().trim().min(1).optional(),
      repository: z.string().trim().min(1).optional(),
    },
    handler: ({ owner, repository }) =>
      runLiveTool("GITHUB", "github_test_connection", "GitHub connection verified", () =>
        testGitHubConnection(owner, repository)
      ),
  },
  {
    name: "github_list_collaborators",
    description: "List repository collaborators and their permission levels.",
    provider: "GITHUB",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      owner: z.string().trim().min(1),
      repository: z.string().trim().min(1),
    },
    handler: ({ owner, repository }) =>
      runLiveTool("GITHUB", "github_list_collaborators", "Collaborators retrieved", async () => ({
        collaborators: await listGitHubCollaborators(owner, repository),
      })),
  },
  {
    name: "github_check_user_access",
    description: "Check whether a specific GitHub user has repository access.",
    provider: "GITHUB",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      owner: z.string().trim().min(1),
      repository: z.string().trim().min(1),
      username: z.string().trim().min(1),
    },
    handler: ({ owner, repository, username }) =>
      runLiveTool("GITHUB", "github_check_user_access", "User access checked", () =>
        checkGitHubUserAccess(owner, repository, username)
      ),
  },
  {
    name: "github_add_collaborator",
    description: "Invite or update an approved GitHub collaborator on a repository.",
    provider: "GITHUB",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "HIGH",
    supportedModes: ["LIVE"],
    inputShape: {
      owner: z.string().trim().min(1),
      repository: z.string().trim().min(1),
      username: z.string().trim().min(1),
      permission: z.enum(["pull", "triage", "push", "maintain", "admin"]).default("pull"),
    },
    handler: ({ owner, repository, username, permission }) =>
      runLiveTool("GITHUB", "github_add_collaborator", "Collaborator invitation processed", () =>
        addGitHubCollaborator(owner, repository, username, permission)
      ),
  },
  {
    name: "github_remove_collaborator",
    description: "Remove an approved GitHub collaborator from a repository.",
    provider: "GITHUB",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "CRITICAL",
    supportedModes: ["LIVE"],
    inputShape: {
      owner: z.string().trim().min(1),
      repository: z.string().trim().min(1),
      username: z.string().trim().min(1),
    },
    handler: ({ owner, repository, username }) =>
      runLiveTool("GITHUB", "github_remove_collaborator", "Collaborator removal executed", () =>
        removeGitHubCollaborator(owner, repository, username)
      ),
  },
];
