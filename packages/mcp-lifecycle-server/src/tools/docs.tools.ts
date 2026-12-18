import { z } from "zod";
import {
  createGoogleDocument,
  getGoogleDocument,
  writeGoogleDocument,
} from "../providers/google-docs.js";
import type { RegisteredMcpTool } from "../types.js";
import { runLiveTool } from "../utils/responses.js";

export const docsTools: RegisteredMcpTool<any>[] = [
  {
    name: "docs_create_document",
    description: "Create a new Google Docs document.",
    provider: "GOOGLE_DOCS",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "MEDIUM",
    supportedModes: ["LIVE"],
    inputShape: {
      title: z.string().trim().min(1).max(200),
    },
    handler: ({ title }) =>
      runLiveTool("GOOGLE_DOCS", "docs_create_document", "Google Doc created", () =>
        createGoogleDocument(title)
      ),
  },
  {
    name: "docs_write_document",
    description: "Insert structured text content into an existing Google Doc.",
    provider: "GOOGLE_DOCS",
    classification: "WRITE",
    requiresApproval: true,
    riskLevel: "MEDIUM",
    supportedModes: ["LIVE"],
    inputShape: {
      documentId: z.string().trim().min(1),
      content: z.string().min(1),
    },
    handler: ({ documentId, content }) =>
      runLiveTool("GOOGLE_DOCS", "docs_write_document", "Google Doc updated", () =>
        writeGoogleDocument(documentId, content)
      ),
  },
  {
    name: "docs_get_document",
    description: "Retrieve Google Doc metadata and text preview.",
    provider: "GOOGLE_DOCS",
    classification: "READ",
    requiresApproval: false,
    riskLevel: "LOW",
    supportedModes: ["LIVE"],
    inputShape: {
      documentId: z.string().trim().min(1),
    },
    handler: ({ documentId }) =>
      runLiveTool("GOOGLE_DOCS", "docs_get_document", "Google Doc retrieved", () =>
        getGoogleDocument(documentId)
      ),
  },
];
