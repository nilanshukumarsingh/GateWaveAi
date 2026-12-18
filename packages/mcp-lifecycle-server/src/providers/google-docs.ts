import { google } from "googleapis";
import { withTransientRetry } from "../utils/errors.js";
import { createGoogleOAuthClient, mapGoogleApiError } from "./google-auth.js";

function getDocsClient() {
  return google.docs({ version: "v1", auth: createGoogleOAuthClient() });
}

export async function createGoogleDocument(title: string) {
  const docs = getDocsClient();
  try {
    const res = await docs.documents.create({
      requestBody: { title },
    });
    return {
      documentId: res.data.documentId ?? "",
      title: res.data.title ?? title,
      revisionId: res.data.revisionId ?? null,
    };
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function writeGoogleDocument(documentId: string, content: string) {
  const docs = getDocsClient();
  try {
    const res = await docs.documents.batchUpdate({
      documentId,
      requestBody: {
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: content,
            },
          },
        ],
      },
    });
    return {
      documentId: res.data.documentId ?? documentId,
      repliesCount: res.data.replies?.length ?? 0,
    };
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}

export async function getGoogleDocument(documentId: string) {
  const docs = getDocsClient();
  try {
    const res = await withTransientRetry(() => docs.documents.get({ documentId }));
    const bodyElements = res.data.body?.content ?? [];
    const textChunks: string[] = [];
    for (const el of bodyElements) {
      for (const pEl of el.paragraph?.elements ?? []) {
        if (pEl.textRun?.content) {
          textChunks.push(pEl.textRun.content);
        }
      }
    }
    return {
      documentId: res.data.documentId ?? documentId,
      title: res.data.title ?? "",
      revisionId: res.data.revisionId ?? null,
      textPreview: textChunks.join("").slice(0, 2000),
    };
  } catch (err) {
    throw mapGoogleApiError(err);
  }
}
