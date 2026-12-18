import type { UserRole } from "@gateweave/shared";
import { prisma } from "../config/prisma.js";

export interface RetrievedPolicySnippet {
  id: string;
  title: string;
  category: string;
  source: string;
  excerpt: string;
}

export async function retrieveRelevantPolicies(params: {
  organizationId: string;
  query: string;
  role: UserRole;
  limit?: number;
}): Promise<RetrievedPolicySnippet[]> {
  const limit = params.limit ?? 4;
  const keywords = params.query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3)
    .slice(0, 6);

  const docs = await prisma.knowledgeDocument.findMany({
    where: {
      organizationId: params.organizationId,
      OR: [{ audienceRole: null }, { audienceRole: params.role }],
    },
    orderBy: { createdAt: "desc" },
  });

  const scored = docs.map((doc) => {
    const haystack = `${doc.title} ${doc.category} ${doc.content}`.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) score += 2;
      if (doc.title.toLowerCase().includes(kw)) score += 3;
    }
    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ doc }) => ({
    id: doc.id,
    title: doc.title,
    category: doc.category,
    source: doc.source,
    excerpt: doc.content.slice(0, 320),
  }));
}
