import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { initiateOffboarding, initiateRoleTransition } from "../workflows/workflows.router.js";
import {
  createEmployeeSchema,
  employeeIdParamSchema,
  listEmployeesQuerySchema,
  updateEmployeeSchema,
} from "./employees.schema.js";
import {
  createEmployee,
  getEmployeeDetail,
  getEmployeeDigitalFootprint,
  listEmployees,
  updateEmployee,
} from "./employees.service.js";
import { scanEmployeeDigitalFootprint } from "./footprint-scan.service.js";

export const employeesRouter = Router();

employeesRouter.use(authenticate, organizationScope);

employeesRouter.get("/", async (req, res, next) => {
  try {
    const query = listEmployeesQuerySchema.parse(req.query);
    const result = await listEmployees(req.auth!, query);
    sendSuccess(res, { employees: result.employees }, 200, { pagination: result.pagination });
  } catch (error) {
    next(error);
  }
});

employeesRouter.get("/:id", async (req, res, next) => {
  try {
    const { id } = employeeIdParamSchema.parse(req.params);
    const employee = await getEmployeeDetail(req.auth!, id);
    sendSuccess(res, { employee }, 200);
  } catch (error) {
    next(error);
  }
});

employeesRouter.post(
  "/",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const input = createEmployeeSchema.parse(req.body);
      const employee = await createEmployee(req.auth!, input);
      sendSuccess(res, { employee }, 201);
    } catch (error) {
      next(error);
    }
  }
);

employeesRouter.patch(
  "/:id",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = employeeIdParamSchema.parse(req.params);
      const input = updateEmployeeSchema.parse(req.body);
      const employee = await updateEmployee(req.auth!, id, input);
      sendSuccess(res, { employee }, 200);
    } catch (error) {
      next(error);
    }
  }
);

employeesRouter.get("/:id/digital-footprint", async (req, res, next) => {
  try {
    const { id } = employeeIdParamSchema.parse(req.params);
    const footprint = await getEmployeeDigitalFootprint(req.auth!, id);
    sendSuccess(res, { footprint }, 200);
  } catch (error) {
    next(error);
  }
});

employeesRouter.post(
  "/:id/digital-footprint/scan",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = employeeIdParamSchema.parse(req.params);
      const scan = await scanEmployeeDigitalFootprint(req.auth!, id);
      sendSuccess(res, { scan }, 200);
    } catch (error) {
      next(error);
    }
  }
);

employeesRouter.post(
  "/:id/offboard",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = employeeIdParamSchema.parse(req.params);
      const body = z
        .object({
          exitDate: z.coerce.date(),
          exitReason: z.string().trim().min(2).max(200),
          transferRecipientId: z.string().uuid().optional(),
          additionalInstructions: z.string().trim().max(500).optional(),
        })
        .parse(req.body);
      const workflow = await initiateOffboarding(req.auth!, id, body);
      sendSuccess(res, { workflow }, 201);
    } catch (error) {
      next(error);
    }
  }
);

employeesRouter.post(
  "/:id/role-transition",
  authorizeRoles("ORG_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = employeeIdParamSchema.parse(req.params);
      const body = z
        .object({
          newDesignation: z.string().trim().min(2).max(120),
          newDepartmentId: z.string().uuid(),
        })
        .parse(req.body);
      const workflow = await initiateRoleTransition(req.auth!, id, body);
      sendSuccess(res, { workflow }, 201);
    } catch (error) {
      next(error);
    }
  }
);
