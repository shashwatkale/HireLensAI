import { useQueries } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { getRecruitmentWorkflow } from "../api/workflows";
import {
  addTrackedWorkflow,
  getTrackedWorkflows,
  removeTrackedWorkflow,
  type TrackedWorkflowMeta,
} from "../lib/workspaceStorage";
import type { WorkflowStateSnapshot } from "../types/api";

export interface TrackedWorkflowRecord {
  meta: TrackedWorkflowMeta;
  snapshot?: WorkflowStateSnapshot;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
}

export function useTrackedWorkflows() {
  const [tracked, setTracked] = useState<TrackedWorkflowMeta[]>(() =>
    getTrackedWorkflows(),
  );

  const trackWorkflow = useCallback((meta: TrackedWorkflowMeta) => {
    setTracked(addTrackedWorkflow(meta));
  }, []);

  const untrackWorkflow = useCallback((threadId: string) => {
    setTracked(removeTrackedWorkflow(threadId));
  }, []);

  const queries = useQueries({
    queries: tracked.map((item) => ({
      queryKey: ["workflow-state", item.threadId],
      queryFn: () => getRecruitmentWorkflow(item.threadId),
      retry: 1,
    })),
  });

  const records: TrackedWorkflowRecord[] = tracked.map((meta, index) => {
    const query = queries[index];
    return {
      meta,
      snapshot: query?.data,
      isLoading: query?.isLoading ?? false,
      isError: query?.isError ?? false,
      error: query?.error,
    };
  });

  return {
    tracked,
    records,
    trackWorkflow,
    untrackWorkflow,
    isAnyLoading: queries.some((q) => q.isLoading),
  };
}
