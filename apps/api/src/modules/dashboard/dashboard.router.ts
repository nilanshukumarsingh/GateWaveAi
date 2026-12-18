import { Router } from "express";
import { authenticate, organizationScope } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { getDashboardOverview } from "./dashboard.service.js";

export const dashboardRouter = Router();

dashboardRouter.use(authenticate, organizationScope);

dashboardRouter.get("/overview", async (req, res, next) => {
  try {
    const overview = await getDashboardOverview(req.auth!);
    sendSuccess(res, overview, 200);
  } catch (error) {
    next(error);
  }
});
