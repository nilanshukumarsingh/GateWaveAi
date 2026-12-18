import { LIFECYCLE_STATUSES } from "@gateweave/shared";
import { z } from "zod";

export const employeeIdParamSchema = z.object({
  id: z.string().uuid("Invalid employee ID format"),
});

export const listEmployeesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  departmentId: z.string().uuid("Invalid departmentId").optional(),
  lifecycleStatus: z.enum(LIFECYCLE_STATUSES).optional(),
  designation: z.string().trim().max(120).optional(),
  sortBy: z.enum(["name", "joiningDate"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const createEmployeeSchema = z
  .object({
    employeeCode: z.string().trim().min(2).max(32),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().transform((v) => v.toLowerCase()),
    designation: z.string().trim().min(2).max(120),
    departmentId: z.string().uuid("Valid departmentId is required"),
    managerId: z.string().uuid("Invalid managerId").nullable().optional(),
    buddyId: z.string().uuid("Invalid buddyId").nullable().optional(),
    joiningDate: z.coerce.date(),
    exitDate: z.coerce.date().nullable().optional(),
  })
  .refine(
    (data) => !data.exitDate || data.exitDate >= data.joiningDate,
    {
      message: "Exit date cannot be earlier than joining date",
      path: ["exitDate"],
    }
  );

export const updateEmployeeSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().transform((v) => v.toLowerCase()).optional(),
    designation: z.string().trim().min(2).max(120).optional(),
    departmentId: z.string().uuid("Invalid departmentId").optional(),
    managerId: z.string().uuid("Invalid managerId").nullable().optional(),
    buddyId: z.string().uuid("Invalid buddyId").nullable().optional(),
    joiningDate: z.coerce.date().optional(),
    exitDate: z.string().nullable().optional(), // validated below or via date coercion
  })
  .strict()
  .refine(
    (data) => !("lifecycleStatus" in data),
    {
      message: "Lifecycle status cannot be modified directly through this endpoint",
    }
  );

export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
