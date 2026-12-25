import { apiClient } from "./client";
import type { AnalyticsOverviewResponse } from "../types/api";

export async function getRecruitmentOverview(): Promise<AnalyticsOverviewResponse> {
  const { data } = await apiClient.get<AnalyticsOverviewResponse>(
    "/api/v1/analytics/overview",
  );
  return data;
}
