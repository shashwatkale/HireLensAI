import { apiClient } from "./client";
import type {
  AnalyzeJobResponse,
  JobCriteria,
  JobRecord,
  JobSearchResponse,
} from "../types/api";

export interface JobSearchPayload {
  job_description: string;
  candidate_ids?: string[] | null;
  sections?: string[] | null;
  top_k?: number;
}

export interface CreateJobPayload {
  title?: string;
  description: string;
  criteria?: JobCriteria;
}

export interface UpdateJobPayload {
  title?: string;
  status?: "active" | "paused" | "closed";
  criteria?: JobCriteria;
}

export async function listJobs(): Promise<JobRecord[]> {
  const { data } = await apiClient.get<JobRecord[]>("/api/v1/jobs");
  return data;
}

export async function createJob(payload: CreateJobPayload): Promise<JobRecord> {
  const { data } = await apiClient.post<JobRecord>("/api/v1/jobs", payload);
  return data;
}

export async function getJob(jobId: string): Promise<JobRecord> {
  const { data } = await apiClient.get<JobRecord>(
    `/api/v1/jobs/${encodeURIComponent(jobId)}`,
  );
  return data;
}

export async function updateJob(
  jobId: string,
  payload: UpdateJobPayload,
): Promise<JobRecord> {
  const { data } = await apiClient.patch<JobRecord>(
    `/api/v1/jobs/${encodeURIComponent(jobId)}`,
    payload,
  );
  return data;
}

export async function analyzeJob(
  jobDescription: string,
): Promise<AnalyzeJobResponse> {
  const { data } = await apiClient.post<AnalyzeJobResponse>(
    "/api/v1/jobs/analyze",
    { job_description: jobDescription },
  );
  return data;
}

export async function searchJobs(
  payload: JobSearchPayload,
): Promise<JobSearchResponse> {
  const { data } = await apiClient.post<JobSearchResponse>(
    "/api/v1/jobs/search",
    payload,
  );
  return data;
}
