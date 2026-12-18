import type { UserRole } from "@gateweave/shared";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "./errorHandler.js";

export const SESSION_COOKIE_NAME = "gw_session";

export interface JwtSessionPayload {
  sub: string;
  orgId: string;
  role: UserRole;
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) cookies[key] = value;
  }
  return cookies;
}

function extractToken(req: Request): string | null {
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    let decoded: JwtSessionPayload;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET) as JwtSessionPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new AppError(401, "TOKEN_EXPIRED", "Session has expired. Please sign in again.");
      }
      throw new AppError(401, "INVALID_TOKEN", "Invalid authentication token");
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        organizationId: true,
        role: true,
        email: true,
        fullName: true,
        isActive: true,
        employeeProfile: {
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Account no longer exists");
    }

    if (!user.isActive) {
      throw new AppError(401, "ACCOUNT_DISABLED", "Account is disabled");
    }

    req.auth = {
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
      email: user.email,
      fullName: user.fullName,
      employeeId: user.employeeProfile?.id ?? null,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

export function organizationScope(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth?.organizationId) {
    next(new AppError(401, "UNAUTHORIZED", "Organization context required"));
    return;
  }

  const candidateOrgId =
    (typeof req.params?.organizationId === "string" && req.params.organizationId) ||
    (typeof req.query?.organizationId === "string" && req.query.organizationId) ||
    (req.body && typeof req.body.organizationId === "string" ? req.body.organizationId : undefined);

  if (candidateOrgId && candidateOrgId !== req.auth.organizationId) {
    next(new AppError(403, "CROSS_ORG_FORBIDDEN", "Cross-organization access is forbidden"));
    return;
  }

  next();
}
