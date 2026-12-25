import { apiClient } from "./client";
import type {
  CandidateCommunicationRecord,
  CandidateContactRecord,
  CandidateInterviewRecord,
  CommunicationStatus,
  CommunicationTemplateType,
  InterviewMode,
  InterviewStatus,
  ShortlistedCandidateItem,
  ShortlistedHistoryResponse,
} from "../types/api";

export interface ContactCorrectionPayload {
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  correction_note?: string;
}

export interface ShortlistStatusPayload {
  communication_status?: CommunicationStatus;
  interview_status?: InterviewStatus;
  hr_notes?: string;
}

export interface CreateCommunicationPayload {
  job_id?: string | null;
  template_type: CommunicationTemplateType;
  channel?: string;
  subject?: string;
  body?: string;
  consent_confirmed: boolean;
  authorize_send: boolean;
}

export interface ScheduleInterviewPayload {
  job_id?: string | null;
  scheduled_at: string;
  mode: InterviewMode;
  interviewer: string;
  meeting_link?: string;
  feedback?: string;
  next_action?: string;
}

export interface UpdateInterviewPayload {
  scheduled_at?: string;
  mode?: InterviewMode;
  interviewer?: string;
  meeting_link?: string;
  status?: Exclude<InterviewStatus, "not_scheduled">;
  feedback?: string;
  next_action?: string;
}

export async function listShortlistedCandidates(params?: {
  job_id?: string;
  communication_status?: string;
  interview_status?: string;
}): Promise<ShortlistedCandidateItem[]> {
  const { data } = await apiClient.get<ShortlistedCandidateItem[]>(
    "/api/v1/shortlisted",
    { params },
  );
  return data;
}

export async function getShortlistedContact(
  candidateId: string,
): Promise<CandidateContactRecord> {
  const { data } = await apiClient.get<CandidateContactRecord>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/contact`,
  );
  return data;
}

export async function extractShortlistedContact(
  candidateId: string,
  force = true,
): Promise<CandidateContactRecord> {
  const { data } = await apiClient.post<CandidateContactRecord>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/extract-contact`,
    null,
    { params: { force } },
  );
  return data;
}

export async function updateShortlistedContact(
  candidateId: string,
  payload: ContactCorrectionPayload,
): Promise<CandidateContactRecord> {
  const { data } = await apiClient.patch<CandidateContactRecord>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/contact`,
    payload,
  );
  return data;
}

export async function updateShortlistStatus(
  candidateId: string,
  payload: ShortlistStatusPayload,
): Promise<{
  shortlist_id: string;
  candidate_id: string;
  communication_status: CommunicationStatus;
  interview_status: InterviewStatus;
  hr_notes: string;
}> {
  const { data } = await apiClient.patch(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/status`,
    payload,
  );
  return data;
}

export async function listCandidateCommunications(
  candidateId: string,
): Promise<CandidateCommunicationRecord[]> {
  const { data } = await apiClient.get<CandidateCommunicationRecord[]>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/communications`,
  );
  return data;
}

export async function createCandidateCommunication(
  candidateId: string,
  payload: CreateCommunicationPayload,
): Promise<CandidateCommunicationRecord> {
  const { data } = await apiClient.post<CandidateCommunicationRecord>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/communications`,
    payload,
  );
  return data;
}

export async function listCandidateInterviews(
  candidateId: string,
): Promise<CandidateInterviewRecord[]> {
  const { data } = await apiClient.get<CandidateInterviewRecord[]>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/interviews`,
  );
  return data;
}

export async function scheduleInterview(
  candidateId: string,
  payload: ScheduleInterviewPayload,
): Promise<CandidateInterviewRecord> {
  const { data } = await apiClient.post<CandidateInterviewRecord>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/interviews`,
    payload,
  );
  return data;
}

export async function updateInterview(
  candidateId: string,
  interviewId: string,
  payload: UpdateInterviewPayload,
): Promise<CandidateInterviewRecord> {
  const { data } = await apiClient.patch<CandidateInterviewRecord>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/interviews/${encodeURIComponent(interviewId)}`,
    payload,
  );
  return data;
}

export async function getShortlistedHistory(
  candidateId: string,
): Promise<ShortlistedHistoryResponse> {
  const { data } = await apiClient.get<ShortlistedHistoryResponse>(
    `/api/v1/shortlisted/${encodeURIComponent(candidateId)}/history`,
  );
  return data;
}

export async function listAllInterviews(
  status?: string,
): Promise<CandidateInterviewRecord[]> {
  const { data } = await apiClient.get<CandidateInterviewRecord[]>(
    "/api/v1/interviews",
    { params: status ? { status } : undefined },
  );
  return data;
}
