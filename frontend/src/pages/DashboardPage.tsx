import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarClock,
  ClipboardCheck,
  GitBranch,
  MailCheck,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getRecruitmentOverview } from "../api/analytics";
import { getApiErrorMessage } from "../api/client";
import { listRecruitmentWorkflows } from "../api/workflows";
import DataTable, { type DataTableColumn } from "../components/ui/DataTable";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/ui/StatCard";
import StatusBadge from "../components/ui/StatusBadge";
import { formatDateTime, formatShortId } from "../lib/formatters";
import type { WorkflowRunSummary } from "../types/api";

export default function DashboardPage() {
  const analyticsQuery = useQuery({
    queryKey: ["analytics-overview"],
    queryFn: getRecruitmentOverview,
  });

  const workflowsQuery = useQuery({
    queryKey: ["workflows-list"],
    queryFn: listRecruitmentWorkflows,
  });

  const workflowColumns: DataTableColumn<WorkflowRunSummary>[] = [
    {
      key: "job",
      header: "Job Title",
      render: (row) => (
        <span className="font-medium text-slate-900">{row.job_title}</span>
      ),
    },
    {
      key: "thread",
      header: "Thread ID",
      render: (row) => (
        <span className="font-mono text-xs text-slate-500">
          {formatShortId(row.thread_id, 12)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "updated",
      header: "Updated",
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(row.updated_at)}
        </span>
      ),
    },
    {
      key: "action",
      header: "Open",
      align: "right",
      render: (row) => (
        <Link
          to={`/workflows?threadId=${encodeURIComponent(row.thread_id)}`}
          className="text-xs font-medium text-[#2563EB] hover:text-blue-700"
        >
          Inspect →
        </Link>
      ),
    },
  ];

  const overview = analyticsQuery.data;
  const workflows = workflowsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Real-time PostgreSQL recruitment metrics across ingestion, evaluations, shortlisting, contact extraction, and interviews."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/candidates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload size={14} />
              Upload Resumes
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <BriefcaseBusiness size={14} />
              Create Job
            </Link>
          </div>
        }
      />

      {analyticsQuery.isLoading ? (
        <LoadingSpinner label="Loading PostgreSQL recruitment analytics..." />
      ) : analyticsQuery.isError ? (
        <ErrorState
          title="Could not load recruitment overview"
          message={getApiErrorMessage(analyticsQuery.error)}
          onRetry={() => analyticsQuery.refetch()}
        />
      ) : overview ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Resumes Processed"
              value={overview.total_resumes_processed}
              sublabel="PostgreSQL candidates"
              icon={Users}
              to="/candidates"
              actionLabel="Browse"
            />
            <StatCard
              label="Active Jobs"
              value={overview.active_jobs}
              sublabel="Open positions"
              icon={BriefcaseBusiness}
              to="/jobs"
              actionLabel="Manage"
            />
            <StatCard
              label="Pending Review"
              value={overview.candidates_pending_review}
              sublabel="Awaiting HR decision"
              icon={ClipboardCheck}
              tone={
                overview.candidates_pending_review > 0 ? "warning" : "default"
              }
              to="/candidates"
              actionLabel="Review"
            />
            <StatCard
              label="Shortlisted"
              value={overview.shortlisted_candidates}
              sublabel="HR approved"
              icon={UserCheck}
              tone="success"
              to="/shortlisted"
              actionLabel="View"
            />
            <StatCard
              label="Contacts Extracted"
              value={overview.contacts_extracted}
              sublabel="Post-shortlist only"
              icon={MailCheck}
              tone="success"
              to="/shortlisted"
              actionLabel="Contacts"
            />
            <StatCard
              label="Interviews"
              value={overview.interviews_scheduled}
              sublabel="Scheduled / rescheduled"
              icon={CalendarClock}
              to="/interviews"
              actionLabel="Calendar"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Recruitment Funnel
                  </h3>
                  <p className="text-xs text-slate-500">
                    Live candidate progression from resume upload to interview
                    scheduling
                  </p>
                </div>
                <BarChart3 size={16} className="text-slate-400" />
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overview.funnel}
                    margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="stage"
                      tick={{ fontSize: 11, fill: "#64748B" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Candidates"
                      fill="#2563EB"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Workflow Status Distribution
                  </h3>
                  <p className="text-xs text-slate-500">
                    Persisted LangGraph recruitment runs in PostgreSQL
                  </p>
                </div>
                <GitBranch size={16} className="text-slate-400" />
              </div>

              {overview.workflow_status_distribution.length === 0 ? (
                <EmptyState
                  icon={GitBranch}
                  title="No workflow runs yet"
                  description="Start a recruitment workflow from the Jobs or Workflows page to track pipeline states here."
                />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overview.workflow_status_distribution.map(
                        (row) => ({
                          status: row.status.replaceAll("_", " "),
                          count: row.count,
                        }),
                      )}
                      margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="status"
                        tick={{ fontSize: 11, fill: "#64748B" }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#64748B" }}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="Runs"
                        fill="#080E20"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Recruitment Workflows
            </h3>
            <p className="text-xs text-slate-500">
              Persisted workflow runs linked to jobs and LangGraph checkpoints
            </p>
          </div>
          <Link
            to="/workflows"
            className="text-xs font-medium text-[#2563EB] hover:text-blue-700"
          >
            Open Workflows →
          </Link>
        </div>

        {workflowsQuery.isLoading ? (
          <LoadingSpinner label="Loading recent workflows..." />
        ) : workflows.length === 0 ? (
          <EmptyState
            icon={GitBranch}
            title="No workflows executed yet"
            description="Create a job and launch a workflow to evaluate uploaded resumes."
          />
        ) : (
          <DataTable
            columns={workflowColumns}
            data={workflows.slice(0, 8)}
            rowKey={(row) => row.thread_id}
          />
        )}
      </section>
    </div>
  );
}
