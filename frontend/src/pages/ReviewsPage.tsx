import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  LoaderCircle,
  Search,
} from "lucide-react";
import { useState } from "react";

import { getApiErrorMessage } from "../api/client";
import { getAuditHistory, recordAuditFeedback } from "../api/audit";
import { getRecruitmentWorkflow } from "../api/workflows";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import type { AuditFeedbackRequest } from "../types/api";

const AUDIT_ACTIONS = [
  { value: "approve_report", label: "Approve Report" },
  { value: "request_more_evidence", label: "Request More Evidence" },
  { value: "reject_report", label: "Reject Report" },
  { value: "manual_review", label: "Manual Review Note" },
] as const;

function AuditHistoryPanel({ threadId }: { threadId: string }) {
  const historyQuery = useQuery({
    queryKey: ["audit-history", threadId],
    queryFn: () => getAuditHistory(threadId),
    enabled: !!threadId,
  });

  if (historyQuery.isLoading) return <LoadingSpinner label="Loading audit history…" />;
  if (historyQuery.isError)
    return (
      <ErrorState
        message={getApiErrorMessage(historyQuery.error)}
        onRetry={() => historyQuery.refetch()}
      />
    );

  const history = historyQuery.data?.history ?? [];

  if (history.length === 0)
    return (
      <EmptyState
        icon={<History size={18} />}
        title="No audit records"
        description="No HR feedback has been recorded for this workflow yet."
      />
    );

  return (
    <div className="space-y-2">
      {history.map((entry) => (
        <div
          key={entry.audit_id}
          className="rounded-lg border border-slate-200 bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge status={entry.action} />
              <span className="text-xs text-slate-500">{entry.actor_id}</span>
            </div>
            <span className="text-xs text-slate-400">
              {new Date(entry.created_at).toLocaleString()}
            </span>
          </div>
          {entry.feedback && (
            <p className="mt-2 text-xs text-slate-600">{entry.feedback}</p>
          )}
          {entry.candidate_id && (
            <p className="mt-1 text-xs text-slate-400">
              Candidate: {entry.candidate_id}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function WorkflowReviewPanel({ threadId }: { threadId: string }) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState("");
  const [action, setAction] = useState<string>(AUDIT_ACTIONS[0].value);
  const [candidateId, setCandidateId] = useState("");

  const workflowQuery = useQuery({
    queryKey: ["workflow", threadId],
    queryFn: () => getRecruitmentWorkflow(threadId),
  });

  const auditMutation = useMutation({
    mutationFn: (payload: AuditFeedbackRequest) =>
      recordAuditFeedback(threadId, payload),
    onSuccess: () => {
      setFeedback("");
      queryClient.invalidateQueries({ queryKey: ["audit-history", threadId] });
    },
  });

  const wf = workflowQuery.data;
  const evaluations = wf?.state.evaluations ?? [];

  return (
    <div className="space-y-5">
      {/* Workflow status */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Workflow Status
          </h3>
          {wf && <StatusBadge status={wf.status} />}
        </div>

        {workflowQuery.isLoading && (
          <LoadingSpinner label="Loading workflow…" />
        )}
        {workflowQuery.isError && (
          <ErrorState message={getApiErrorMessage(workflowQuery.error)} />
        )}

        {wf && (
          <div className="text-xs text-slate-500 space-y-1">
            <p>Thread: <span className="font-mono">{threadId}</span></p>
            {wf.next_nodes.length > 0 && (
              <p>Next nodes: {wf.next_nodes.join(", ")}</p>
            )}
          </div>
        )}
      </div>

      {/* Candidate evaluations */}
      {evaluations.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Candidate Evaluations ({evaluations.length})
          </h3>
          <p className="mb-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
            Evidence-match scores are not hiring probabilities. HR must inspect
            original resume evidence before making employment decisions.
          </p>
          <div className="divide-y divide-slate-100">
            {evaluations.map((ev) => (
              <div key={ev.candidate_id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {ev.filename}
                    </p>
                    <p className="text-xs text-slate-500">
                      Match: {(ev.evidence_match_score * 100).toFixed(1)}% ·{" "}
                      {ev.demonstrated_count} demonstrated ·{" "}
                      {ev.not_demonstrated_count} not demonstrated
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCandidateId(ev.candidate_id)}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      candidateId === ev.candidate_id
                        ? "border-blue-300 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Select
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Record feedback */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          Record HR Feedback
        </h3>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Action
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:bg-white"
            >
              {AUDIT_ACTIONS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          {candidateId && (
            <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
              <CheckCircle2 size={13} />
              Feedback will be linked to candidate: {candidateId.slice(0, 8)}…
              <button
                type="button"
                onClick={() => setCandidateId("")}
                className="ml-auto text-blue-500 hover:text-blue-700"
              >
                Clear
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Feedback
            </label>
            <textarea
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Enter HR feedback, observations, or decision rationale…"
              className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:bg-white"
            />
          </div>

          {auditMutation.isError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={13} />
              {getApiErrorMessage(auditMutation.error)}
            </div>
          )}

          {auditMutation.isSuccess && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 size={13} />
              Feedback recorded (ID:{" "}
              {auditMutation.data.audit_id.slice(0, 8)}…)
            </div>
          )}

          <button
            type="button"
            disabled={auditMutation.isPending || !feedback.trim()}
            onClick={() =>
              auditMutation.mutate({
                action,
                feedback,
                candidate_id: candidateId || null,
              })
            }
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {auditMutation.isPending ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <ClipboardCheck size={14} />
            )}
            Record Feedback
          </button>
        </div>
      </div>

      {/* Audit history */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          Audit History
        </h3>
        <AuditHistoryPanel threadId={threadId} />
      </div>
    </div>
  );
}

export default function ReviewsPage() {
  const [threadInput, setThreadInput] = useState("");
  const [activeThreadId, setActiveThreadId] = useState("");

  function handleLoad() {
    const id = threadInput.trim();
    if (id) {
      setActiveThreadId(id);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR Reviews"
        description="Inspect AI-generated evaluations, record human feedback, and maintain audit history."
      />

      {/* Thread lookup */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-1 text-sm font-semibold text-slate-900">
          Load Workflow for Review
        </h3>
        <p className="mb-3 text-xs text-slate-500">
          Enter a recruitment workflow thread ID to inspect evaluations and
          record HR feedback.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={threadInput}
            onChange={(e) => setThreadInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLoad()}
            placeholder="Workflow thread ID…"
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:bg-white"
          />
          <button
            type="button"
            disabled={!threadInput.trim()}
            onClick={handleLoad}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Search size={14} />
            Load
          </button>
        </div>
      </div>

      {/* Review panel */}
      {activeThreadId ? (
        <WorkflowReviewPanel threadId={activeThreadId} />
      ) : (
        <EmptyState
          icon={<Clock size={20} />}
          title="No workflow loaded"
          description="Enter a workflow thread ID above to begin the HR review process."
        />
      )}
    </div>
  );
}
