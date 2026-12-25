import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Clock,
  GitBranch,
  MessageSquarePlus,
  User,
  UserCheck,
  UserX,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { getAuditHistory, recordAuditFeedback } from "../api/audit";
import { getApiErrorMessage } from "../api/client";
import { getCandidateScorecard } from "../api/evaluations";
import { listJobs } from "../api/jobs";
import {
  getCandidateDetail,
  markCandidatePending,
  rejectCandidate,
  shortlistCandidate,
} from "../api/resumes";
import Scorecard from "../components/evaluations/Scorecard";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import { useTrackedWorkflows } from "../hooks/useTrackedWorkflows";
import { formatDateTime, formatShortId } from "../lib/formatters";

export default function CandidateDetailPage() {
  const { candidateId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { records } = useTrackedWorkflows();

  const evaluatedThreads = records.filter((record) =>
    record.snapshot?.state.evaluations?.some(
      (ev) => ev.candidate_id === candidateId,
    ),
  );

  const selectedThreadId =
    searchParams.get("threadId") ??
    evaluatedThreads[0]?.meta.threadId ??
    records[0]?.meta.threadId ??
    "";

  const [manualThreadId, setManualThreadId] = useState("");
  const [feedback, setFeedback] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [decisionComments, setDecisionComments] = useState("");

  const detailQuery = useQuery({
    queryKey: ["candidate-detail", candidateId],
    queryFn: () => getCandidateDetail(candidateId),
    enabled: Boolean(candidateId),
  });

  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: listJobs,
  });

  const scorecardQuery = useQuery({
    queryKey: ["candidate-scorecard", selectedThreadId, candidateId],
    queryFn: () => getCandidateScorecard(selectedThreadId, candidateId),
    enabled: Boolean(selectedThreadId && candidateId),
    retry: false,
  });

  const auditQuery = useQuery({
    queryKey: ["audit-history", selectedThreadId],
    queryFn: () => getAuditHistory(selectedThreadId),
    enabled: Boolean(selectedThreadId),
  });

  const refreshDecisionQueries = () => {
    queryClient.invalidateQueries({
      queryKey: ["candidate-detail", candidateId],
    });
    queryClient.invalidateQueries({ queryKey: ["candidates"] });
    queryClient.invalidateQueries({ queryKey: ["shortlisted"] });
    queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
  };

  const shortlistMutation = useMutation({
    mutationFn: () =>
      shortlistCandidate(candidateId, {
        job_id: selectedJobId || null,
        thread_id: selectedThreadId || null,
        comments: decisionComments.trim(),
      }),
    onSuccess: refreshDecisionQueries,
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectCandidate(candidateId, {
        job_id: selectedJobId || null,
        thread_id: selectedThreadId || null,
        comments: decisionComments.trim(),
      }),
    onSuccess: refreshDecisionQueries,
  });

  const pendingMutation = useMutation({
    mutationFn: () =>
      markCandidatePending(candidateId, {
        job_id: selectedJobId || null,
        thread_id: selectedThreadId || null,
        comments: decisionComments.trim(),
      }),
    onSuccess: refreshDecisionQueries,
  });

  const feedbackMutation = useMutation({
    mutationFn: (text: string) =>
      recordAuditFeedback(selectedThreadId, {
        candidate_id: candidateId,
        action: "criterion_reviewed",
        feedback: text,
      }),
    onSuccess: () => {
      setFeedback("");
      queryClient.invalidateQueries({
        queryKey: ["audit-history", selectedThreadId],
      });
    },
  });

  const candidate = detailQuery.data;
  const isShortlisted = candidate?.shortlists.some(
    (s) => s.decision === "shortlisted",
  );
  const currentDecision = candidate?.shortlists[0]?.decision ?? "pending";

  const candidateAuditHistory = (auditQuery.data?.history ?? []).filter(
    (entry) => entry.candidate_id === candidateId || entry.candidate_id === null,
  );

  function handleThreadLoad(event: FormEvent) {
    event.preventDefault();
    const id = manualThreadId.trim();
    if (!id) return;
    setSearchParams({ threadId: id });
    setManualThreadId("");
  }

  const decisionPending =
    shortlistMutation.isPending ||
    rejectMutation.isPending ||
    pendingMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          candidate?.full_name || candidate?.filename || "Candidate Evaluation"
        }
        description={`Candidate ID: ${candidateId}${
          candidate?.headline ? ` · ${candidate.headline}` : ""
        }`}
        action={
          <div className="flex items-center gap-2">
            {isShortlisted && (
              <Link
                to="/shortlisted"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <UserCheck size={14} />
                Open in Shortlisted
              </Link>
            )}
            <Link
              to="/candidates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={14} />
              Back to Candidates
            </Link>
          </div>
        }
      />

      {/* Profile + Explicit HR Shortlisting Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          {detailQuery.isLoading ? (
            <LoadingSpinner label="Loading candidate profile..." />
          ) : detailQuery.isError ? (
            <ErrorState message={getApiErrorMessage(detailQuery.error)} />
          ) : candidate ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <User size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {candidate.filename}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Experience:{" "}
                      {candidate.profile.experience_years !== null &&
                      candidate.profile.experience_years !== undefined
                        ? `${candidate.profile.experience_years} year(s)`
                        : "Not specified in resume"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={currentDecision} />
                  <StatusBadge status={candidate.processing_status} />
                </div>
              </div>

              {candidate.profile.professional_summary && (
                <p className="text-xs leading-relaxed text-slate-600">
                  {candidate.profile.professional_summary}
                </p>
              )}

              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Extracted Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(candidate.profile.skills ?? []).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {(candidate.profile.work_experience ?? []).length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Work Experience
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {candidate.profile.work_experience!.map((exp, idx) => (
                      <li key={`${exp.company ?? "exp"}-${idx}`}>
                        <span className="font-medium text-slate-800">
                          {[exp.job_title, exp.company]
                            .filter(Boolean)
                            .join(" at ") || "Role"}
                        </span>
                        {exp.duration ? ` (${exp.duration})` : ""}
                        {exp.description ? ` — ${exp.description}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(candidate.profile.education ?? []).length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Education
                  </p>
                  <ul className="list-inside list-disc text-xs text-slate-600">
                    {candidate.profile.education!.map((edu, idx) => {
                      const label =
                        typeof edu === "string"
                          ? edu
                          : [edu.degree, edu.institution, edu.graduation_year]
                              .filter(Boolean)
                              .join(" · ");
                      return <li key={`${label}-${idx}`}>{label}</li>;
                    })}
                  </ul>
                </div>
              )}

              <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                Privacy notice: Personal contact fields are withheld from
                evaluation views and extracted automatically only when an
                authorized HR user shortlists the candidate.
              </p>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              HR Shortlisting Decision
            </h3>
            <StatusBadge status={currentDecision} />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Shortlisting requires an explicit HR decision and automatically
            extracts validated contact information from the original resume.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="shortlist-job"
                className="block text-[11px] font-medium text-slate-600"
              >
                Associated Job (optional)
              </label>
              <select
                id="shortlist-job"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="">General Talent Pool</option>
                {(jobsQuery.data ?? []).map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={2}
              value={decisionComments}
              onChange={(e) => setDecisionComments(e.target.value)}
              placeholder="HR decision rationale or shortlisting note..."
              className="w-full rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500"
            />

            {(shortlistMutation.isError ||
              rejectMutation.isError ||
              pendingMutation.isError) && (
              <ErrorState
                message={getApiErrorMessage(
                  shortlistMutation.error ??
                    rejectMutation.error ??
                    pendingMutation.error,
                )}
              />
            )}

            {shortlistMutation.isSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                Candidate shortlisted. Contact extraction status:{" "}
                <strong>
                  {shortlistMutation.data.contact_extraction_status}
                </strong>
                .{" "}
                <Link to="/shortlisted" className="underline">
                  Manage contact &amp; outreach →
                </Link>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={decisionPending}
                onClick={() => shortlistMutation.mutate()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <UserCheck size={14} />
                Shortlist &amp; Extract Contact
              </button>
              <button
                type="button"
                disabled={decisionPending}
                onClick={() => pendingMutation.mutate()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Clock size={14} />
                Pending
              </button>
              <button
                type="button"
                disabled={decisionPending}
                onClick={() => rejectMutation.mutate()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <UserX size={14} />
                Reject
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Thread Selector + Explainable Scorecard */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <GitBranch size={15} className="text-[#2563EB]" />
          <span className="font-medium text-slate-700">Workflow Thread:</span>
          {records.length > 0 ? (
            <select
              aria-label="Select workflow thread"
              value={selectedThreadId}
              onChange={(event) =>
                setSearchParams({ threadId: event.target.value })
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[#2563EB]"
            >
              {records.map((item) => (
                <option key={item.meta.threadId} value={item.meta.threadId}>
                  {item.snapshot?.state.job_criteria?.job_title ??
                    item.meta.jobTitle}{" "}
                  ({formatShortId(item.meta.threadId)})
                </option>
              ))}
            </select>
          ) : (
            <span className="text-slate-500">No tracked threads</span>
          )}
        </div>

        <form onSubmit={handleThreadLoad} className="flex gap-2">
          <input
            type="text"
            value={manualThreadId}
            onChange={(event) => setManualThreadId(event.target.value)}
            placeholder="Or enter thread ID..."
            aria-label="Workflow thread ID"
            className="w-48 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Load
          </button>
        </form>
      </section>

      {!selectedThreadId ? (
        <EmptyState
          icon={GitBranch}
          title="No workflow evaluation selected"
          description="Run a recruitment workflow or enter a workflow thread ID above to inspect criterion-level evidence citations."
          action={
            <Link
              to="/workflows"
              className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Go to Workflows
            </Link>
          }
        />
      ) : scorecardQuery.isLoading ? (
        <LoadingSpinner label="Loading explainable scorecard..." />
      ) : scorecardQuery.isError ? (
        <ErrorState
          title="Scorecard unavailable for this thread"
          message={getApiErrorMessage(scorecardQuery.error)}
          onRetry={() => scorecardQuery.refetch()}
        />
      ) : scorecardQuery.data ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Scorecard scorecard={scorecardQuery.data} />
          </div>

          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                HR Evidence Feedback
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Stored separately in PostgreSQL audit history without altering
                AI assessments.
              </p>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!feedback.trim()) return;
                  feedbackMutation.mutate(feedback.trim());
                }}
                className="mt-3 space-y-2.5"
              >
                <textarea
                  rows={3}
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Record human verification or correction note..."
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                />
                {feedbackMutation.isError && (
                  <ErrorState
                    title="Audit save failed"
                    message={getApiErrorMessage(feedbackMutation.error)}
                  />
                )}
                <button
                  type="submit"
                  disabled={feedbackMutation.isPending || !feedback.trim()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <MessageSquarePlus size={14} />
                  {feedbackMutation.isPending
                    ? "Saving..."
                    : "Record HR Feedback"}
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Audit History ({candidateAuditHistory.length})
              </h3>
              {candidateAuditHistory.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No audit entries recorded for this candidate yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {candidateAuditHistory.map((entry) => (
                    <li key={entry.audit_id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={entry.action} variant="info" />
                        <span className="text-slate-400">
                          {formatDateTime(entry.created_at)}
                        </span>
                      </div>
                      {entry.feedback && (
                        <p className="mt-1 text-slate-700">{entry.feedback}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Actor: {entry.actor_id}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
