import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface SandboxState {
  workspaceUsers: Record<
    string,
    { email: string; suspended: boolean; oauthGrants: string[]; updatedAt: string }
  >;
  slackMembers: Record<
    string,
    { email: string; active: boolean; licenseReclaimed: boolean; updatedAt: string }
  >;
  jiraTasks: Record<
    string,
    { issueKey: string; assignee: string; updatedAt: string }
  >;
  driveOwnership: Record<
    string,
    { fileId: string; ownerEmail: string; updatedAt: string }
  >;
  licenses: Record<
    string,
    { employeeEmail: string; application: string; status: "ACTIVE" | "RECLAIMED"; updatedAt: string }
  >;
}

const DEFAULT_STATE_PATH = path.join(os.tmpdir(), "gateweave-sandbox-state.json");

function getStateFilePath(): string {
  return process.env.GATEWEAVE_SANDBOX_STATE_FILE || DEFAULT_STATE_PATH;
}

function createInitialState(): SandboxState {
  const now = new Date().toISOString();
  return {
    workspaceUsers: {
      "rahul.mehta@acme.test": {
        email: "rahul.mehta@acme.test",
        suspended: false,
        oauthGrants: ["oauth-grant-figma", "oauth-grant-notion"],
        updatedAt: now,
      },
    },
    slackMembers: {
      "rahul.mehta@acme.test": {
        email: "rahul.mehta@acme.test",
        active: true,
        licenseReclaimed: false,
        updatedAt: now,
      },
    },
    jiraTasks: {
      "ENG-412": {
        issueKey: "ENG-412",
        assignee: "rahul.mehta@acme.test",
        updatedAt: now,
      },
    },
    driveOwnership: {
      "sandbox-gdrive-arch-docs": {
        fileId: "sandbox-gdrive-arch-docs",
        ownerEmail: "rahul.mehta@acme.test",
        updatedAt: now,
      },
    },
    licenses: {
      "rahul.mehta@acme.test::Figma": {
        employeeEmail: "rahul.mehta@acme.test",
        application: "Figma",
        status: "ACTIVE",
        updatedAt: now,
      },
      "rahul.mehta@acme.test::Slack": {
        employeeEmail: "rahul.mehta@acme.test",
        application: "Slack",
        status: "ACTIVE",
        updatedAt: now,
      },
    },
  };
}

export async function readSandboxState(): Promise<SandboxState> {
  const filePath = getStateFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as SandboxState;
  } catch {
    const initial = createInitialState();
    await writeSandboxState(initial);
    return initial;
  }
}

export async function writeSandboxState(state: SandboxState): Promise<void> {
  const filePath = getStateFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(state, null, 2), "utf8");
}
