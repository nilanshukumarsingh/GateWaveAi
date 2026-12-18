import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { answerCopilotQuery } from "../../ai/ai.service.js";
import { prisma } from "../../config/prisma.js";
import { authenticate, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { getDashboardOverview } from "../dashboard/dashboard.service.js";

export const copilotRouter = Router();
copilotRouter.use(authenticate, organizationScope);

copilotRouter.get("/history", async (req, res, next) => {
  try {
    const messages = await prisma.copilotMessage.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        userId: req.auth!.userId,
      },
      orderBy: { createdAt: "asc" },
      take: 40,
    });
    sendSuccess(res, { messages });
  } catch (error) {
    next(error);
  }
});

copilotRouter.post("/chat", async (req, res, next) => {
  try {
    const { message } = z
      .object({ message: z.string().trim().min(2).max(1000) })
      .parse(req.body);

    const overview = await getDashboardOverview(req.auth!);

    await prisma.copilotMessage.create({
      data: {
        organizationId: req.auth!.organizationId,
        userId: req.auth!.userId,
        role: "user",
        content: message,
      },
    });

    const response = await answerCopilotQuery({
      organizationId: req.auth!.organizationId,
      userId: req.auth!.userId,
      role: req.auth!.role,
      query: message,
      contextSummary: overview.metrics,
    });

    const assistantMsg = await prisma.copilotMessage.create({
      data: {
        organizationId: req.auth!.organizationId,
        userId: req.auth!.userId,
        role: "assistant",
        content: response.answer,
        references: response.policyReferences as unknown as Prisma.InputJsonValue,
        proposedAction: response.proposedAction as unknown as Prisma.InputJsonValue,
      },
    });

    sendSuccess(res, { response, messageRecord: assistantMsg });
  } catch (error) {
    next(error);
  }
});
