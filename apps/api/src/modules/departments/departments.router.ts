import type { DepartmentDto } from "@gateweave/shared";
import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { authenticate, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const departmentsRouter = Router();

departmentsRouter.use(authenticate, organizationScope);

departmentsRouter.get("/", async (req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      where: { organizationId: req.auth!.organizationId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
      },
    });

    const data: DepartmentDto[] = departments;
    sendSuccess(res, { departments: data }, 200);
  } catch (error) {
    next(error);
  }
});
