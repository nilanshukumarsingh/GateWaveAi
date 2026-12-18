import type { AuthenticatedUser } from "@gateweave/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import { getCurrentUser, login as apiLogin, logout as apiLogout } from "../services/authService";

interface AuthContextValue {
  user: AuthenticatedUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    retry: false,
    staleTime: 60_000,
  });

  const login = async (email: string, password: string) => {
    const loggedInUser = await apiLogin(email, password);
    queryClient.setQueryData(["auth", "me"], loggedInUser);
    await queryClient.invalidateQueries({ queryKey: ["employees"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    return loggedInUser;
  };

  const logout = async () => {
    await queryClient.cancelQueries({ queryKey: ["auth", "me"] });
    await apiLogout().catch(() => undefined);
    queryClient.clear();
    queryClient.setQueryData(["auth", "me"], null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
