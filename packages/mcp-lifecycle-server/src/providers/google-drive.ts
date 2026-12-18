import { google } from "googleapis";
import { withTransientRetry } from "../utils/errors.js";
import { createGoogleOAuthClient, mapGoogleApiError } from "./google-auth.js";

function getDriveClient() {
  return google.drive({ version: "v3", auth: createGoogleOAuthClient() });
}

export async function testDriveConnection() {
  const drive = getDriveClient();
  try {
    const res = await withTransientRetry(() =>
      drive.about.get({ fields: "user(displayName,emailAddress)" })
    );
    return {
      connected: true,
      user: res.data.user ?? null,
      capabilities: [
        "drive_test_connection",
        "drive_list_files",
        "drive_list_permissions",
        "drive_grant_permission",
        "drive_revoke_permission",
        "drive_transfer_ownership",
      ],
    };
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function listDriveFiles(query?: string, folderId?: string) {
  const drive = getDriveClient();
  const qParts = ["trashed = false"];
  if (folderId) {
    qParts.push(`'${folderId.replace(/'/g, "\\'")}' in parents`);
  }
  if (query) {
    qParts.push(`name contains '${query.replace(/'/g, "\\'")}'`);
  }

  const files: Array<{
    id: string;
    name: string;
    mimeType: string;
    owners: Array<{ displayName?: string | null; emailAddress?: string | null }>;
    modifiedTime: string | null;
    capabilities: Record<string, boolean | undefined>;
  }> = [];

  try {
    let pageToken: string | undefined;
    for (let page = 0; page < 5; page++) {
      const res = await withTransientRetry(() =>
        drive.files.list({
          q: qParts.join(" and "),
          pageSize: 50,
          pageToken,
          fields:
            "nextPageToken, files(id, name, mimeType, owners(displayName,emailAddress), modifiedTime, capabilities(canShare,canEdit))",
        })
      );

      for (const f of res.data.files ?? []) {
        if (!f.id || !f.name) continue;
        files.push({
          id: f.id,
          name: f.name,
          mimeType: f.mimeType ?? "unknown",
          owners: f.owners ?? [],
          modifiedTime: f.modifiedTime ?? null,
          capabilities: {
            canShare: f.capabilities?.canShare ?? undefined,
            canEdit: f.capabilities?.canEdit ?? undefined,
          },
        });
      }

      if (!res.data.nextPageToken) break;
      pageToken = res.data.nextPageToken;
    }
    return files;
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function listDrivePermissions(fileId: string) {
  const drive = getDriveClient();
  try {
    const res = await withTransientRetry(() =>
      drive.permissions.list({
        fileId,
        fields: "permissions(id,type,emailAddress,role,permissionDetails)",
      })
    );
    return (res.data.permissions ?? []).map((p) => ({
      permissionId: p.id ?? "",
      type: p.type ?? "unknown",
      emailAddress: p.emailAddress ?? null,
      role: p.role ?? "reader",
      inheritedDetails: p.permissionDetails ?? [],
    }));
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function grantDrivePermission(
  fileId: string,
  emailAddress: string,
  role: "reader" | "commenter" | "writer"
) {
  const drive = getDriveClient();
  try {
    const res = await drive.permissions.create({
      fileId,
      sendNotificationEmail: false,
      requestBody: {
        type: "user",
        role,
        emailAddress,
      },
      fields: "id,type,emailAddress,role",
    });

    return {
      fileId,
      permissionId: res.data.id ?? "",
      emailAddress: res.data.emailAddress ?? emailAddress,
      role: res.data.role ?? role,
    };
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function revokeDrivePermission(fileId: string, permissionId: string) {
  const drive = getDriveClient();
  try {
    await drive.permissions.delete({ fileId, permissionId });
    return {
      fileId,
      permissionId,
      revoked: true,
      limitationNote:
        "Direct permission deleted. Inherited folder permissions, group memberships, or public link sharing must be checked separately.",
    };
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function transferDriveOwnership(fileId: string, newOwnerEmail: string) {
  const drive = getDriveClient();
  try {
    const res = await drive.permissions.create({
      fileId,
      transferOwnership: true,
      requestBody: {
        type: "user",
        role: "owner",
        emailAddress: newOwnerEmail,
      },
      fields: "id,role,emailAddress,pendingOwner",
    });

    return {
      fileId,
      permissionId: res.data.id ?? "",
      newOwnerEmail,
      pendingOwner: Boolean(res.data.pendingOwner),
      role: res.data.role ?? "owner",
      manualReviewRequired: Boolean(res.data.pendingOwner),
    };
  } catch (err) {
    const mapped = mapGoogleApiError(err);
    return {
      fileId,
      newOwnerEmail,
      manualReviewRequired: true,
      status: "MANUAL_REVIEW" as const,
      reason: mapped.message,
    };
  }
}
