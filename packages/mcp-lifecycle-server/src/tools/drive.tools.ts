import { z } from "zod";
import {
  grantDrivePermission,
  listDriveFiles,
  listDrivePermissions,
  revokeDrivePermission,
  testDriveConnection,
  transferDriveOwnership,
} from "../providers/google-drive.js";
import type { RegisteredMcpTool } from "../types.js";
import { buildToolResult, runLiveTool } from "../utils/responses.js";

export const driveTools: RegisteredMcpTool<any>[] = [
  {
    name: "drive_test_connection",
    description: "Check whether Google Drive OAuth credentials are valid.",
    provider: "GOOGLE_DRIVE",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {},
    handler: () =>
      runLiveTool("GOOGLE_DRIVE", "drive_test_connection", "Google Drive connection verified", () =>
        testDriveConnection()
      ),
  },
  {
    name: "drive_list_files",
    description: "List accessible Google Drive files with optional search query or folder filter.",
    provider: "GOOGLE_DRIVE",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      query: z.string().trim().optional(),
      folderId: z.string().trim().optional(),
    },
    handler: ({ query, folderId }) =>
      runLiveTool("GOOGLE_DRIVE", "drive_list_files", "Drive files retrieved", async () => ({
        files: await listDriveFiles(query, folderId),
      })),
  },
  {
    name: "drive_list_permissions",
    description: "List permissions on a Google Drive file.",
    provider: "GOOGLE_DRIVE",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      fileId: z.string().trim().min(1),
    },
    handler: ({ fileId }) =>
      runLiveTool("GOOGLE_DRIVE", "drive_list_permissions", "Drive permissions retrieved", async () => ({
        fileId,
        permissions: await listDrivePermissions(fileId),
      })),
  },
  {
    name: "drive_grant_permission",
    description: "Grant an approved Google Drive file permission to a user email.",
    provider: "GOOGLE_DRIVE",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "HIGH",
    supportedModes: ["LIVE"],
    inputShape: {
      fileId: z.string().trim().min(1),
      emailAddress: z.string().trim().email(),
      role: z.enum(["reader", "commenter", "writer"]).default("reader"),
    },
    handler: ({ fileId, emailAddress, role }) =>
      runLiveTool("GOOGLE_DRIVE", "drive_grant_permission", "Drive permission granted", () =>
        grantDrivePermission(fileId, emailAddress, role)
      ),
  },
  {
    name: "drive_revoke_permission",
    description: "Revoke an approved direct Google Drive permission by permissionId.",
    provider: "GOOGLE_DRIVE",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "CRITICAL",
    supportedModes: ["LIVE"],
    inputShape: {
      fileId: z.string().trim().min(1),
      permissionId: z.string().trim().min(1),
    },
    handler: ({ fileId, permissionId }) =>
      runLiveTool("GOOGLE_DRIVE", "drive_revoke_permission", "Drive permission revoked", () =>
        revokeDrivePermission(fileId, permissionId)
      ),
  },
  {
    name: "drive_transfer_ownership",
    description: "Attempt Google Drive file ownership transfer or return MANUAL_REVIEW if restricted.",
    provider: "GOOGLE_DRIVE",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "HIGH",
    supportedModes: ["LIVE"],
    inputShape: {
      fileId: z.string().trim().min(1),
      newOwnerEmail: z.string().trim().email(),
    },
    handler: async ({ fileId, newOwnerEmail }) => {
      const res = await runLiveTool(
        "GOOGLE_DRIVE",
        "drive_transfer_ownership",
        "Ownership transfer processed",
        () => transferDriveOwnership(fileId, newOwnerEmail)
      );
      if (res.success && (res.data as { manualReviewRequired?: boolean }).manualReviewRequired) {
        return buildToolResult({
          success: true,
          provider: "GOOGLE_DRIVE",
          toolName: "drive_transfer_ownership",
          executionMode: "LIVE",
          status: "MANUAL_REVIEW",
          message: "Ownership transfer requires manual review or pending owner acceptance.",
          data: res.data,
        });
      }
      return res;
    },
  },
];
