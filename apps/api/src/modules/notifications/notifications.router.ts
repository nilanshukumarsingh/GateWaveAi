import { Router } from "express";
import { z } from "zod";
import { authenticate, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { listUserNotifications, markNotificationRead } from "./notifications.service.js";

export const notificationsRouter = Router();
notificationsRouter.use(authenticate, organizationScope);

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const notifications = await listUserNotifications(
      req.auth!.organizationId,
      req.auth!.userId,
      req.auth!.role
    );
    sendSuccess(res, { notifications });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch("/:id/read", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    await markNotificationRead(req.auth!.organizationId, id);
    sendSuccess(res, { updated: true });
  } catch (error) {
    next(error);
  }
});
