import { Router } from "express";
import { env } from "../../config/env.js";
import {
  authenticate,
  organizationScope,
  SESSION_COOKIE_NAME,
} from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { loginSchema } from "./auth.schema.js";
import { getAuthenticatedUserById, loginWithEmailAndPassword } from "./auth.service.js";

export const authRouter = Router();

const COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const { user, token } = await loginWithEmailAndPassword(parsed.email, parsed.password);

    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: COOKIE_MAX_AGE_MS,
    });

    sendSuccess(res, { user }, 200);
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  });

  sendSuccess(res, { loggedOut: true }, 200);
});

authRouter.get("/me", authenticate, organizationScope, async (req, res, next) => {
  try {
    const user = await getAuthenticatedUserById(req.auth!.userId);
    sendSuccess(res, { user }, 200);
  } catch (error) {
    next(error);
  }
});
