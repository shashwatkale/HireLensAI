import { apiClient } from "./client";
import type {
  AuditFeedbackRequest,
  AuditHistoryResponse,
  AuditRecordResponse,
} from "../types/api";

export async function recordAuditFeedback(
  threadId: string,
  payload: AuditFeedbackRequest,
): Promise<AuditRecordResponse> {
  const { data } = await apiClient.post<AuditRecordResponse>(
    `/api/v1/audit/${encodeURIComponent(threadId)}`,
    payload,
  );
  return data;
}

export async function getAuditHistory(
  threadId: string,
): Promise<AuditHistoryResponse> {
  const { data } = await apiClient.get<AuditHistoryResponse>(
    `/api/v1/audit/${encodeURIComponent(threadId)}`,
  );
  return data;
}
