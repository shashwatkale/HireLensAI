import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  List,
  Save,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { getApiErrorMessage } from "../api/client";
import { listAllInterviews, updateInterview } from "../api/shortlisted";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import { formatDateTime } from "../lib/formatters";
import type { CandidateInterviewRecord, InterviewStatus } from "../types/api";

function InterviewCard({
  interview,
}: {
  interview: CandidateInterviewRecord;
}) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Exclude<InterviewStatus, "not_scheduled">>(
    (interview.status as Exclude<InterviewStatus, "not_scheduled">) ||
      "scheduled",
  );
  const [feedback, setFeedback] = useState(interview.feedback);
  const [nextAction, setNextAction] = useState(interview.next_action);
  const [editing, setEditing] = useState(false);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateInterview(interview.candidate_id, interview.id, {
        status,
        feedback,
        next_action: nextAction,
      }),
    onSuccess: () => {
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
      queryClient.invalidateQueries({ queryKey: ["shortlisted"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
    },
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/candidates/${interview.candidate_id}`}
              className="text-sm font-semibold text-slate-900 hover:text-[#2563EB]"
            >
              {interview.candidate_name ?? interview.candidate_id}
            </Link>
            <StatusBadge status={interview.status} />
            <StatusBadge status={interview.mode} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {formatDateTime(interview.scheduled_at)} · Interviewer:{" "}
            <span className="font-medium text-slate-700">
              {interview.interviewer}
            </span>
            {interview.job_title ? ` · ${interview.job_title}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {interview.meeting_link && (
            <a
              href={interview.meeting_link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
            >
              Meeting Link
              <ExternalLink size={12} />
            </a>
          )}
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {editing ? "Close" : "Update Feedback"}
          </button>
        </div>
      </div>

      {(interview.feedback || interview.next_action) && !editing && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
          {interview.feedback && <p>Feedback: {interview.feedback}</p>}
          {interview.next_action && (
            <p className="mt-1 text-slate-500">
              Next action: {interview.next_action}
            </p>
          )}
        </div>
      )}

      {editing && (
        <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as Exclude<
                      InterviewStatus,
                      "not_scheduled"
                    >,
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
              >
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Next Action
              </label>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Move to offer stage"
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <textarea
            rows={2}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Interview feedback summary..."
            className="w-full rounded-lg border border-slate-200 p-2 text-xs outline-none focus:border-blue-500"
          />

          {updateMutation.isError && (
            <ErrorState message={getApiErrorMessage(updateMutation.error)} />
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save size={13} />
              {updateMutation.isPending ? "Saving..." : "Save Interview Update"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InterviewsPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  const interviewsQuery = useQuery({
    queryKey: ["interviews", statusFilter],
    queryFn: () => listAllInterviews(statusFilter || undefined),
  });

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, CandidateInterviewRecord[]>();
    for (const item of interviewsQuery.data ?? []) {
      const dayKey = new Date(item.scheduled_at).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const existing = groups.get(dayKey) ?? [];
      existing.push(item);
      groups.set(dayKey, existing);
    }
    return Array.from(groups.entries());
  }, [interviewsQuery.data]);

  const interviews = interviewsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interviews"
        description="Track upcoming candidate interviews, daily schedule, status transitions, and interviewer feedback."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                viewMode === "list"
                  ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <List size={14} />
              Upcoming List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                viewMode === "calendar"
                  ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <CalendarClock size={14} />
              Calendar View
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={15} className="text-[#2563EB]" />
          <span className="text-xs font-medium text-slate-700">
            {interviews.length} interview(s)
          </span>
        </div>

        <select
          aria-label="Filter interviews by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="rescheduled">Rescheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {interviewsQuery.isLoading ? (
        <LoadingSpinner label="Loading interviews..." />
      ) : interviewsQuery.isError ? (
        <ErrorState
          title="Could not load interviews"
          message={getApiErrorMessage(interviewsQuery.error)}
          onRetry={() => interviewsQuery.refetch()}
        />
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No interviews scheduled yet"
          description="Schedule an interview from a shortlisted candidate's workspace on the Shortlisted page."
          action={
            <Link
              to="/shortlisted"
              className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Go to Shortlisted
            </Link>
          }
        />
      ) : viewMode === "list" ? (
        <div className="space-y-3">
          {interviews.map((interview) => (
            <InterviewCard key={interview.id} interview={interview} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groupedByDate.map(([dateLabel, dayInterviews]) => (
            <section
              key={dateLabel}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <h3 className="border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                {dateLabel}
              </h3>
              <div className="mt-3 space-y-2.5">
                {dayInterviews.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/candidates/${item.candidate_id}`}
                        className="font-semibold text-slate-900 hover:text-[#2563EB]"
                      >
                        {item.candidate_name ?? item.candidate_id}
                      </Link>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 text-slate-600">
                      {new Date(item.scheduled_at).toLocaleTimeString(
                        undefined,
                        { hour: "2-digit", minute: "2-digit" },
                      )}{" "}
                      · {item.mode} · {item.interviewer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
