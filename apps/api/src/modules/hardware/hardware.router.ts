import { HardwareStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorizeRoles, organizationScope } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { recordAuditLog } from "../audit/audit.service.js";

export const hardwareRouter = Router();
hardwareRouter.use(authenticate, organizationScope);

hardwareRouter.get("/", async (req, res, next) => {
  try {
    const where: Record<string, unknown> = { organizationId: req.auth!.organizationId };
    if (req.auth!.role === "EMPLOYEE") {
      where.assignedEmployeeId = req.auth!.employeeId ?? "__none__";
    }
    const assets = await prisma.hardwareAsset.findMany({
      where,
      include: {
        assignedEmployee: {
          select: { id: true, fullName: true, employeeCode: true, lifecycleStatus: true },
        },
      },
      orderBy: { assetTag: "asc" },
    });
    sendSuccess(res, { assets });
  } catch (error) {
    next(error);
  }
});

hardwareRouter.post(
  "/",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          assetTag: z.string().trim().min(2).max(40),
          name: z.string().trim().min(2).max(120),
          assetType: z.string().trim().min(2).max(40),
          serialNumber: z.string().trim().max(80).optional(),
        })
        .parse(req.body);

      const asset = await prisma.hardwareAsset.create({
        data: {
          organizationId: req.auth!.organizationId,
          assetTag: body.assetTag,
          name: body.name,
          assetType: body.assetType,
          serialNumber: body.serialNumber ?? null,
          status: HardwareStatus.AVAILABLE,
        },
      });
      await recordAuditLog({
        organizationId: req.auth!.organizationId,
        actorId: req.auth!.userId,
        actorType: "USER",
        action: "HARDWARE_CREATED",
        entityType: "HardwareAsset",
        entityId: asset.id,
        metadata: { assetTag: asset.assetTag, name: asset.name },
      });
      sendSuccess(res, { asset }, 201);
    } catch (error) {
      next(error);
    }
  }
);

hardwareRouter.post(
  "/:id/assign",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const { employeeId } = z.object({ employeeId: z.string().uuid() }).parse(req.body);

      const emp = await prisma.employee.findFirst({
        where: { id: employeeId, organizationId: req.auth!.organizationId },
      });
      if (!emp) throw new AppError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");

      const updated = await prisma.hardwareAsset.updateMany({
        where: { id, organizationId: req.auth!.organizationId },
        data: {
          assignedEmployeeId: employeeId,
          status: HardwareStatus.ASSIGNED,
          assignedAt: new Date(),
          returnedAt: null,
        },
      });
      if (updated.count === 0) throw new AppError(404, "ASSET_NOT_FOUND", "Hardware asset not found");

      await recordAuditLog({
        organizationId: req.auth!.organizationId,
        actorId: req.auth!.userId,
        actorType: "USER",
        action: "HARDWARE_ASSIGNED",
        entityType: "HardwareAsset",
        entityId: id,
        metadata: { employeeId },
      });
      sendSuccess(res, { assigned: true });
    } catch (error) {
      next(error);
    }
  }
);

hardwareRouter.post(
  "/:id/request-return",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN", "HR_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const updated = await prisma.hardwareAsset.updateMany({
        where: { id, organizationId: req.auth!.organizationId },
        data: { status: HardwareStatus.RETURN_PENDING },
      });
      if (updated.count === 0) throw new AppError(404, "ASSET_NOT_FOUND", "Hardware asset not found");
      sendSuccess(res, { status: HardwareStatus.RETURN_PENDING });
    } catch (error) {
      next(error);
    }
  }
);

hardwareRouter.post(
  "/:id/confirm-return",
  authorizeRoles("ORG_ADMIN", "IT_ADMIN"),
  async (req, res, next) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const updated = await prisma.hardwareAsset.updateMany({
        where: { id, organizationId: req.auth!.organizationId },
        data: {
          status: HardwareStatus.RETURNED,
          returnedAt: new Date(),
          assignedEmployeeId: null,
        },
      });
      if (updated.count === 0) throw new AppError(404, "ASSET_NOT_FOUND", "Hardware asset not found");

      await recordAuditLog({
        organizationId: req.auth!.organizationId,
        actorId: req.auth!.userId,
        actorType: "USER",
        action: "HARDWARE_RETURN_CONFIRMED",
        entityType: "HardwareAsset",
        entityId: id,
        metadata: { note: "Physical return confirmed by IT Admin; software access must be revoked separately." },
      });
      sendSuccess(res, { status: HardwareStatus.RETURNED });
    } catch (error) {
      next(error);
    }
  }
);
