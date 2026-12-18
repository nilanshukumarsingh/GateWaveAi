import { USER_ROLES } from "@gateweave/shared";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const knowledgeRouter = Router();
knowledgeRouter.use(authenticate, organizationScope);

knowledgeRouter.get("/", async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";

    const documents = await prisma.knowledgeDocument.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        OR: [{ audienceRole: null }, { audienceRole: req.auth!.role }],
        ...(category ? { category } : {}),
        ...(search
          ? {
              AND: [
                {
                  OR: [
                    { title: { contains: search, mode: "insensitive" } },
                    { content: { contains: search, mode: "insensitive" } },
                  ],
                },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    sendSuccess(res, { documents });
  } catch (error) {
    next(error);
  }
});

knowledgeRouter.post(
  "/",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          title: z.string().trim().min(2).max(160),
          category: z.string().trim().min(2).max(80),
          content: z.string().trim().min(10),
          source: z.string().trim().min(2).max(80),
          audienceRole: z.enum(USER_ROLES).nullable().optional(),
        })
        .parse(req.body);

      const doc = await prisma.knowledgeDocument.create({
        data: {
          organizationId: req.auth!.organizationId,
          title: body.title,
          category: body.category,
          content: body.content,
          source: body.source,
          audienceRole: body.audienceRole ?? null,
        },
      });
      sendSuccess(res, { document: doc }, 201);
    } catch (error) {
      next(error);
    }
  }
);
