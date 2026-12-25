import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  GitBranch,
  LoaderCircle,
  Play,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { recordAuditFeedback } from "../api/audit";
import { getApiErrorMessage } from "../api/client";
import { getEvaluationComparison } from "../api/evaluations";
import {
  getRecruitmentWorkflow,
  resumeRecruitmentWorkflow,
  startRecruitmentWorkflow,
} from "../api/workflows";
import ReviewPanel from "../components/reviews/ReviewPanel";
import DataTable, { type DataTableColumn } from "../components/ui/DataTable";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import WorkflowStatus from "../components/workflows/WorkflowStatus";
import { useTrackedWorkflows } from "../hooks/useTrackedWorkflows";
import { formatDateTime, formatShortId } from "../lib/formatters";
import { getSavedJobs } from "../lib/workspaceStorage";
import type {
  ComparisonCandidateRow,
  HumanReviewDecisionPayload,
} from "../types/api";

export default function WorkflowsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { records, trackWorkflow, untrackWorkflow } = useTrackedWorkflows();

  const savedJobs = getSavedJobs();
  const activeThreadId =
    searchParams.get("threadId") ?? records[0]?.meta.threadId ?? "";

  const [jobDescription, setJobDescription] = useState(
    () => savedJobs[0]?.description ?? "",
  );
  const [topK, setTopK] = useState(5);
  const [threadLookupInput, setThreadLookupInput] = useState("");
  const [criteriaComments, setCriteriaComments] = useState("");

  const workflowQuery = useQuery({
    queryKey: ["workflow-state", activeThreadId],
    queryFn: () => getRecruitmentWorkflow(activeThreadId),
    enabled: Boolean(activeThreadId),
  });

  const comparisonQuery = useQuery({
    queryKey: ["evaluation-comparison", activeThreadId],
    queryFn: () => getEvaluationComparison(activeThreadId),
    enabled:
      Boolean(activeThreadId) &&
      (workflowQuery.data?.state.evaluations?.length ?? 0) > 0,
  });

  const startMutation = useMutation({
    mutationFn: () =>
      startRecruitmentWorkflow({
        job_description: jobDescription.trim(),
        candidate_ids: null,
        top_k: topK,
      }),
    onSuccess: (data) => {
      const criteriaTitle =
        data.interrupts?.[0]?.value?.criteria?.job_title ??
        "Recruitment Workflow";
      trackWorkflow({
        threadId: data.thread_id,
        jobTitle: criteriaTitle,
        createdAt: new Date().toISOString(),
      });
      setSearchParams({ threadId: data.thread_id });
      queryClient.invalidateQueries({
        queryKey: ["workflow-state", data.thread_id],
      });
    },
  });

  const criteriaDecisionMutation = useMutation({
    mutationFn: (approved: boolean) =>
      resumeRecruitmentWorkflow(activeThreadId, {
        approved,
        edited_criteria: null,
        comments: criteriaComments.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workflow-state", activeThreadId],
      });
      queryClient.invalidateQueries({
        queryKey: ["evaluation-comparison", activeThreadId],
      });
    },
  });

  const reviewDecisionMutation = useMutation({
    mutationFn: (decision: HumanReviewDecisionPayload) =>
      resumeRecruitmentWorkflow(activeThreadId, decision),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workflow-state", activeThreadId],
      });
      queryClient.invalidateQueries({
        queryKey: ["evaluation-comparison", activeThreadId],
      });
    },
  });

  const auditMutation = useMutation({
    mutationFn: (feedback: string) =>
      recordAuditFeedback(activeThreadId, {
        action: "workflow_feedback",
        feedback,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["audit-history", activeThreadId],
      });
    },
  });

  function handleStartSubmit(event: FormEvent) {
    event.preventDefault();
    if (jobDescription.trim().length < 20) return;
    startMutation.mutate();
  }

  function handleLookupSubmit(event: FormEvent) {
    event.preventDefault();
    const id = threadLookupInput.trim();
    if (!id) return;
    trackWorkflow({
      threadId: id,
      jobTitle: `Thread ${formatShortId(id)}`,
      createdAt: new Date().toISOString(),
    });
    setSearchParams({ threadId: id });
    setThreadLookupInput("");
  }

  const snapshot = workflowQuery.data;
  const workflowStatus = snapshot?.status ?? "";
  const criteria = snapshot?.state.job_criteria;

  const comparisonColumns: DataTableColumn<ComparisonCandidateRow>[] = [
    {
      key: "candidate",
      header: "Candidate",
      render: (row) => (
        <Link
          to={`/candidates/${row.candidate_id}?threadId=${encodeURIComponent(activeThreadId)}`}
          className="font-medium text-[#2563EB] hover:underline"
        >
          {row.filename || formatShortId(row.candidate_id)}
        </Link>
      ),
    },
    {
      key: "score",
      header: "Evidence Match",
      align: "right",
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {row.evidence_match_score.toFixed(2)}%
        </span>
      ),
    },
    {
      key: "demonstrated",
      header: "Demonstrated",
      align: "right",
      render: (row) => row.demonstrated,
    },
    {
      key: "partial",
      header: "Partial",
      align: "right",
      render: (row) => row.partially_demonstrated,
    },
    {
      key: "missing",
      header: "Not Dem.",
      align: "right",
      render: (row) => row.not_demonstrated,
    },
    {
      key: "unverified",
      header: "Unverified",
      align: "right",
      render: (row) => row.unverified,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workflows"
        description="Start, pause, approve criteria, and monitor LangGraph recruitment runs persisted in PostgreSQL."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Start Recruitment Workflow
            </h3>
            <form onSubmit={handleStartSubmit} className="mt-3 space-y-3">
              {savedJobs.length > 0 && (
                <div>
                  <label
                    htmlFor="saved-job-select"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Fill from saved job draft
                  </label>
                  <select
                    id="saved-job-select"
                    defaultValue=""
                    onChange={(event) => {
                      const chosen = savedJobs.find(
                        (j) => j.id === event.target.value,
                      );
                      if (chosen) setJobDescription(chosen.description);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#2563EB]"
                  >
                    <option value="">Select a saved job...</option>
                    {savedJobs.map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="wf-jd"
                  className="block text-xs font-medium text-slate-700"
                >
                  Job Description
                </label>
                <textarea
                  id="wf-jd"
                  rows={5}
                  required
                  minLength={20}
                  value={jobDescription}
                  onChange={(event) => setJobDescription(event.target.value)}
                  placeholder="Enter job description (min 20 characters)..."
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="wf-topk"
                  className="block text-xs font-medium text-slate-700"
                >
                  Top K Candidates (1–30)
                </label>
                <input
                  id="wf-topk"
                  type="number"
                  min={1}
                  max={30}
                  value={topK}
                  onChange={(event) => setTopK(Number(event.target.value) || 10)}
                  className="mt-1 w-28 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                />
              </div>

              {startMutation.isError && (
                <ErrorState
                  title="Start failed"
                  message={getApiErrorMessage(startMutation.error)}
                />
              )}

              <button
                type="submit"
                disabled={
                  startMutation.isPending || jobDescription.trim().length < 20
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {startMutation.isPending ? (
                  <>
                    <LoaderCircle size={14} className="animate-spin" />
                    Analyzing JD…
                  </>
                ) : (
                  <>
                    <Play size={14} />
                    Start Workflow
                  </>
                )}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Load Thread by ID
            </h3>
            <form onSubmit={handleLookupSubmit} className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={threadLookupInput}
                onChange={(event) => setThreadLookupInput(event.target.value)}
                placeholder="Paste workflow thread UUID..."
                aria-label="Workflow thread ID"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#2563EB]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Search size={13} />
                Load
              </button>
            </form>

            {records.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Tracked Threads ({records.length})
                </p>
                <ul className="space-y-1.5">
                  {records.map((item) => {
                    const selected = item.meta.threadId === activeThreadId;
                    return (
                      <li
                        key={item.meta.threadId}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          selected
                            ? "border-[#2563EB] bg-blue-50"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSearchParams({ threadId: item.meta.threadId })
                          }
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate font-medium text-slate-900">
                            {item.snapshot?.state.job_criteria?.job_title ??
                              item.meta.jobTitle}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                            {formatShortId(item.meta.threadId, 12)} ·{" "}
                            {formatDateTime(item.meta.createdAt)}
                          </p>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge
                            status={
                              item.snapshot?.status ??
                              (item.isError ? "error" : "in_progress")
                            }
                          />
                          <button
                            type="button"
                            aria-label="Remove thread from workspace"
                            onClick={() => untrackWorkflow(item.meta.threadId)}
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-5 lg:col-span-8">
          {!activeThreadId ? (
            <EmptyState
              icon={GitBranch}
              title="No workflow thread selected"
              description="Start a new recruitment workflow or load an existing thread ID to inspect criteria approval, candidate evaluations, and human review."
            />
          ) : workflowQuery.isLoading ? (
            <LoadingSpinner label="Loading LangGraph checkpoint state..." />
          ) : workflowQuery.isError ? (
            <ErrorState
              title="Could not load workflow"
              message={getApiErrorMessage(workflowQuery.error)}
              onRetry={() => workflowQuery.refetch()}
            />
          ) : snapshot ? (
            <>
              <WorkflowStatus
                threadId={activeThreadId}
                status={workflowStatus}
              />

              {criteria && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Job Criteria: {criteria.job_title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {criteria.role_summary}
                      </p>
                    </div>
                    <StatusBadge
                      status={
                        snapshot.state.criteria_approved
                          ? "criteria_approved"
                          : workflowStatus === "criteria_rejected"
                            ? "criteria_rejected"
                            : "awaiting_criteria_approval"
                      }
                    />
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Required Skills
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {criteria.required_skills.map((skill) => (
                          <span
                            key={skill.name}
                            className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800"
                          >
                            {skill.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Preferred Skills
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {criteria.preferred_skills.length === 0 ? (
                          <span className="text-xs text-slate-400">None</span>
                        ) : (
                          criteria.preferred_skills.map((skill) => (
                            <span
                              key={skill.name}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                            >
                              {skill.name}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {workflowStatus === "awaiting_criteria_approval" && (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      <label
                        htmlFor="criteria-comments"
                        className="block text-xs font-medium text-slate-700"
                      >
                        HR Approval Comments
                      </label>
                      <input
                        id="criteria-comments"
                        type="text"
                        value={criteriaComments}
                        onChange={(event) =>
                          setCriteriaComments(event.target.value)
                        }
                        placeholder="Reviewed and approved by HR."
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                      />

                      {criteriaDecisionMutation.isError && (
                        <ErrorState
                          title="Resume failed"
                          message={getApiErrorMessage(
                            criteriaDecisionMutation.error,
                          )}
                        />
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={criteriaDecisionMutation.isPending}
                          onClick={() => criteriaDecisionMutation.mutate(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                          {criteriaDecisionMutation.isPending ? (
                            <>
                              <LoaderCircle
                                size={14}
                                className="animate-spin"
                              />
                              Retrieving &amp; Evaluating Candidates…
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={14} />
                              Approve Criteria &amp; Evaluate Candidates
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={criteriaDecisionMutation.isPending}
                          onClick={() => criteriaDecisionMutation.mutate(false)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                        >
                          <XCircle size={14} />
                          Reject Criteria
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {(snapshot.state.validation_errors?.length ?? 0) > 0 && (
                <ErrorState
                  title="Evidence validation errors"
                  message={snapshot.state.validation_errors!.join(" | ")}
                />
              )}

              {comparisonQuery.data && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Candidate Comparison (
                      {comparisonQuery.data.comparison.candidate_count})
                    </h3>
                    <Link
                      to={`/reviews?threadId=${encodeURIComponent(activeThreadId)}`}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Open HR Review Workspace →
                    </Link>
                  </div>

                  <DataTable
                    columns={comparisonColumns}
                    data={comparisonQuery.data.comparison.comparison}
                    rowKey={(row) => row.candidate_id}
                  />
                </section>
              )}

              {workflowStatus === "awaiting_human_review" && (
                <>
                  {reviewDecisionMutation.isError && (
                    <ErrorState
                      title="Decision failed"
                      message={getApiErrorMessage(reviewDecisionMutation.error)}
                    />
                  )}
                  <ReviewPanel
                    threadId={activeThreadId}
                    workflowStatus={workflowStatus}
                    isSubmitting={reviewDecisionMutation.isPending}
                    isRecordingAudit={auditMutation.isPending}
                    onDecision={(decision) =>
                      reviewDecisionMutation.mutate(decision)
                    }
                    onRecordFeedback={(feedback) =>
                      auditMutation.mutate(feedback)
                    }
                  />
                </>
              )}

              {workflowStatus === "completed" &&
                snapshot.state.final_report && (
                  <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-xs text-emerald-950">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 size={16} className="text-emerald-600" />
                      Final Recruitment Report Approved
                    </div>
                    <p className="mt-1.5 text-emerald-900">
                      {String(
                        snapshot.state.final_report.disclaimer ??
                          "This report supports human review.",
                      )}
                    </p>
                  </section>
                )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
