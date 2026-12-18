import type { UserRole } from "@gateweave/shared";
import { prisma } from "../../config/prisma.js";

export async function createNotification(params: {
  organizationId: string;
  userId?: string | null;
  targetRole?: UserRole | null;
  title: string;
  message: string;
  category: string;
  entityType?: string;
  entityId?: string;
}) {
  return prisma.notification.create({
    data: {
      organizationId: params.organizationId,
      userId: params.userId ?? null,
      targetRole: params.targetRole ?? null,
      title: params.title,
      message: params.message,
      category: params.category,
      entityType: params.entityType ?? null,
      entityId: params.entityId ?? null,
    },
  });
}

export async function listUserNotifications(
  organizationId: string,
  userId: string,
  role: UserRole
) {
  return prisma.notification.findMany({
    where: {
      organizationId,
      OR: [
        { userId },
        { targetRole: role },
        { userId: null, targetRole: null },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}

export async function markNotificationRead(organizationId: string, id: string) {
  return prisma.notification.updateMany({
    where: { id, organizationId },
    data: { isRead: true },
  });
}
