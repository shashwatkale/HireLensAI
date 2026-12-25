import { apiClient } from "./client";
import type {
  CandidateDetailResponse,
  CandidateSearchResponse,
  CandidateSummary,
  ResumeUploadResponse,
  ShortlistActionResponse,
} from "../types/api";

export interface ShortlistActionPayload {
  job_id?: string | null;
  thread_id?: string | null;
  comments?: string;
}

export async function uploadResumes(
  files: File[],
): Promise<ResumeUploadResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const { data } = await apiClient.post<ResumeUploadResponse>(
    "/api/v1/resumes/upload",
    formData,
    {
      headers: {
        "Content-Type": undefined,
      },
    },
  );
  return data;
}

export async function listCandidates(): Promise<CandidateSummary[]> {
  const { data } = await apiClient.get<CandidateSummary[]>(
    "/api/v1/candidates/",
  );
  return data;
}

export async function getCandidateDetail(
  candidateId: string,
): Promise<CandidateDetailResponse> {
  const { data } = await apiClient.get<CandidateDetailResponse>(
    `/api/v1/candidates/${encodeURIComponent(candidateId)}`,
  );
  return data;
}

export async function shortlistCandidate(
  candidateId: string,
  payload: ShortlistActionPayload = {},
): Promise<ShortlistActionResponse> {
  const { data } = await apiClient.post<ShortlistActionResponse>(
    `/api/v1/candidates/${encodeURIComponent(candidateId)}/shortlist`,
    payload,
  );
  return data;
}

export async function rejectCandidate(
  candidateId: string,
  payload: ShortlistActionPayload = {},
): Promise<ShortlistActionResponse> {
  const { data } = await apiClient.post<ShortlistActionResponse>(
    `/api/v1/candidates/${encodeURIComponent(candidateId)}/reject`,
    payload,
  );
  return data;
}

export async function markCandidatePending(
  candidateId: string,
  payload: ShortlistActionPayload = {},
): Promise<ShortlistActionResponse> {
  const { data } = await apiClient.post<ShortlistActionResponse>(
    `/api/v1/candidates/${encodeURIComponent(candidateId)}/pending`,
    payload,
  );
  return data;
}

export async function searchCandidates(
  query: string,
  limit = 10,
): Promise<CandidateSearchResponse> {
  const { data } = await apiClient.get<CandidateSearchResponse>(
    "/api/v1/candidates/search",
    {
      params: { query, limit },
    },
  );
  return data;
}
