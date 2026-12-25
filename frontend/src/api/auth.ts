import { apiClient } from "./client";
import type { AuthUser, LoginResponse } from "../types/api";

export async function loginHr(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>("/api/v1/auth/login", {
    email,
    password,
  });
  return data;
}

export async function getCurrentHrUser(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>("/api/v1/auth/me");
  return data;
}
