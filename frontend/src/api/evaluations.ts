import { apiClient } from "./client";
import type { CandidateScorecard, ComparisonResponse } from "../types/api";

export async function getEvaluationComparison(
  threadId: string,
): Promise<ComparisonResponse> {
  const { data } = await apiClient.get<ComparisonResponse>(
    `/api/v1/evaluations/${encodeURIComponent(threadId)}/comparison`,
  );
  return data;
}

export async function getCandidateScorecard(
  threadId: string,
  candidateId: string,
): Promise<CandidateScorecard> {
  const { data } = await apiClient.get<CandidateScorecard>(
    `/api/v1/evaluations/${encodeURIComponent(threadId)}/candidates/${encodeURIComponent(candidateId)}`,
  );
  return data;
}
