import type { UserRole } from "@gateweave/shared";

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: UserRole;
  email: string;
  fullName: string;
  employeeId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
