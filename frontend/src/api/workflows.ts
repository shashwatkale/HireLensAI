import { apiClient } from "./client";
import type {
  CriteriaApprovalPayload,
  HumanReviewDecisionPayload,
  WorkflowRunResponse,
  WorkflowRunSummary,
  WorkflowStateSnapshot,
} from "../types/api";

export interface StartWorkflowPayload {
  job_id?: string | null;
  job_description: string;
  candidate_ids?: string[] | null;
  top_k?: number;
}

export async function listRecruitmentWorkflows(): Promise<WorkflowRunSummary[]> {
  const { data } = await apiClient.get<WorkflowRunSummary[]>(
    "/api/v1/workflows/recruitment",
  );
  return data;
}

export async function startRecruitmentWorkflow(
  payload: StartWorkflowPayload,
): Promise<WorkflowRunResponse> {
  const { data } = await apiClient.post<WorkflowRunResponse>(
    "/api/v1/workflows/recruitment",
    payload,
    { timeout: 600_000 },
  );
  return data;
}

export async function resumeRecruitmentWorkflow(
  threadId: string,
  resume:
    | CriteriaApprovalPayload
    | HumanReviewDecisionPayload
    | Record<string, unknown>,
): Promise<WorkflowRunResponse> {
  const { data } = await apiClient.post<WorkflowRunResponse>(
    `/api/v1/workflows/recruitment/${encodeURIComponent(threadId)}/resume`,
    { resume },
    { timeout: 600_000 },
  );
  return data;
}

export async function getRecruitmentWorkflow(
  threadId: string,
): Promise<WorkflowStateSnapshot> {
  const { data } = await apiClient.get<WorkflowStateSnapshot>(
    `/api/v1/workflows/recruitment/${encodeURIComponent(threadId)}`,
  );
  return data;
}
