import type { AuthenticatedUser } from "@gateweave/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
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
  const [signedOut, setSignedOut] = useState(false);

  const { data: cachedUser = null, isLoading: isCheckingSession } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
  const user = signedOut ? null : cachedUser;
  const isLoading = isCheckingSession && !signedOut;

  const login = async (email: string, password: string) => {
    const loggedInUser = await apiLogin(email, password);
    setSignedOut(false);
    queryClient.setQueryData(["auth", "me"], loggedInUser);
    await queryClient.invalidateQueries({ queryKey: ["employees"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    return loggedInUser;
  };

  const logout = async () => {
    setSignedOut(true);
    await queryClient.cancelQueries({ queryKey: ["auth", "me"] });
    await apiLogout().catch(() => undefined);
    queryClient.setQueryData(["auth", "me"], null);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== "auth",
    });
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
