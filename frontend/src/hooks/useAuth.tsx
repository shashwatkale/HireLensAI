import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { getCurrentHrUser, loginHr } from "../api/auth";
import {
  getStoredToken,
  setStoredToken,
  UNAUTHORIZED_EVENT,
} from "../api/client";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getStoredToken());

  const meQuery = useQuery({
    queryKey: ["auth-me", token],
    queryFn: getCurrentHrUser,
    enabled: Boolean(token),
    retry: false,
  });

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setStoredToken(null);
      setToken(null);
      queryClient.clear();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [queryClient]);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await loginHr(email, password);
      setStoredToken(response.access_token);
      setToken(response.access_token);
      queryClient.setQueryData(
        ["auth-me", response.access_token],
        response.user,
      );
    },
    [queryClient],
  );

  const user = token ? (meQuery.data ?? null) : null;
  const isLoading = Boolean(token) && meQuery.isLoading;

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
