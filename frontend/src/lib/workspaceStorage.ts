import type { JobCriteria } from "../types/api";

export interface SavedJobDraft {
  id: string;
  title: string;
  description: string;
  criteria: JobCriteria;
  createdAt: string;
}

export interface TrackedWorkflowMeta {
  threadId: string;
  jobTitle: string;
  createdAt: string;
}

const JOBS_STORAGE_KEY = "hirelens_saved_jobs_v1";
const WORKFLOWS_STORAGE_KEY = "hirelens_tracked_workflows_v1";

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing modes.
  }
}

export function getSavedJobs(): SavedJobDraft[] {
  return safeReadJson<SavedJobDraft[]>(JOBS_STORAGE_KEY, []);
}

export function saveJobDraft(job: SavedJobDraft): SavedJobDraft[] {
  const current = getSavedJobs().filter((item) => item.id !== job.id);
  const next = [job, ...current];
  safeWriteJson(JOBS_STORAGE_KEY, next);
  return next;
}

export function removeJobDraft(jobId: string): SavedJobDraft[] {
  const next = getSavedJobs().filter((item) => item.id !== jobId);
  safeWriteJson(JOBS_STORAGE_KEY, next);
  return next;
}

export function getTrackedWorkflows(): TrackedWorkflowMeta[] {
  return safeReadJson<TrackedWorkflowMeta[]>(WORKFLOWS_STORAGE_KEY, []);
}

export function addTrackedWorkflow(
  meta: TrackedWorkflowMeta,
): TrackedWorkflowMeta[] {
  const current = getTrackedWorkflows().filter(
    (item) => item.threadId !== meta.threadId,
  );
  const next = [meta, ...current];
  safeWriteJson(WORKFLOWS_STORAGE_KEY, next);
  return next;
}

export function removeTrackedWorkflow(
  threadId: string,
): TrackedWorkflowMeta[] {
  const next = getTrackedWorkflows().filter(
    (item) => item.threadId !== threadId,
  );
  safeWriteJson(WORKFLOWS_STORAGE_KEY, next);
  return next;
}
