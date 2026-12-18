import type { AuthenticatedUser } from "@gateweave/shared";
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../middleware/errorHandler.js";
import { recordAuditLog } from "../audit/audit.service.js";

function toAuthenticatedUser(user: {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  role: AuthenticatedUser["role"];
  isActive: boolean;
  organization: { name: string; slug: string };
  employeeProfile: { id: string } | null;
}): AuthenticatedUser {
  return {
    id: user.id,
    organizationId: user.organizationId,
    organizationName: user.organization.name,
    organizationSlug: user.organization.slug,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    employeeId: user.employeeProfile?.id ?? null,
  };
}

export async function loginWithEmailAndPassword(
  email: string,
  password: string
): Promise<{ user: AuthenticatedUser; token: string }> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      organization: { select: { name: true, slug: true } },
      employeeProfile: { select: { id: true } },
    },
  });

  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  if (!user.isActive) {
    throw new AppError(401, "ACCOUNT_DISABLED", "This account has been disabled");
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const token = jwt.sign(
    {
      sub: user.id,
      orgId: user.organizationId,
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"] }
  );

  await recordAuditLog({
    organizationId: user.organizationId,
    actorId: user.id,
    actorType: "USER",
    action: "AUTH_LOGIN_SUCCESS",
    entityType: "User",
    entityId: user.id,
    metadata: {
      role: user.role,
      email: user.email,
    },
  });

  return {
    user: toAuthenticatedUser(user),
    token,
  };
}

export async function getAuthenticatedUserById(userId: string): Promise<AuthenticatedUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: { select: { name: true, slug: true } },
      employeeProfile: { select: { id: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, "UNAUTHORIZED", "Session is no longer valid");
  }

  return toAuthenticatedUser(user);
}
