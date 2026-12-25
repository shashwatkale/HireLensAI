import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  GitBranch,
  Info,
  LoaderCircle,
  Plus,
  Search,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { getApiErrorMessage } from "../api/client";
import { createJob, listJobs, searchJobs, updateJob } from "../api/jobs";
import { startRecruitmentWorkflow } from "../api/workflows";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import { useTrackedWorkflows } from "../hooks/useTrackedWorkflows";
import { formatDateTime } from "../lib/formatters";
import type { JobRecord, JobSearchResponse } from "../types/api";

export default function JobsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { trackWorkflow } = useTrackedWorkflows();

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [titleOverride, setTitleOverride] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [searchResult, setSearchResult] = useState<JobSearchResponse | null>(
    null,
  );

  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: listJobs,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createJob({
        title: titleOverride.trim() || undefined,
        description: jobDescription.trim(),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
      setSelectedJobId(created.id);
      setTitleOverride("");
      setJobDescription("");
      setSearchResult(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      jobId,
      status,
    }: {
      jobId: string;
      status: "active" | "paused" | "closed";
    }) => updateJob(jobId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
    },
  });

  const startWorkflowMutation = useMutation({
    mutationFn: async (job: JobRecord) => {
      const res = await startRecruitmentWorkflow({
        job_id: job.id,
        job_description: job.description,
        candidate_ids: null,
        top_k: 5,
      });
      return { res, job };
    },
    onSuccess: ({ res, job }) => {
      trackWorkflow({
        threadId: res.thread_id,
        jobTitle: job.title,
        createdAt: new Date().toISOString(),
      });
      queryClient.invalidateQueries({ queryKey: ["workflows-list"] });
      navigate(`/workflows?threadId=${encodeURIComponent(res.thread_id)}`);
    },
  });

  const previewSearchMutation = useMutation({
    mutationFn: (description: string) =>
      searchJobs({ job_description: description, top_k: 5 }),
    onSuccess: (data) => setSearchResult(data),
  });

  const jobs = jobsQuery.data ?? [];
  const selectedJob =
    jobs.find((job) => job.id === selectedJobId) ?? jobs[0] ?? null;

  function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    if (jobDescription.trim().length < 20) return;
    createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description="Create persistent job requisitions, extract structured criteria with Qwen3, preview hybrid retrieval matches, and launch recruitment workflows."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Create &amp; Analyze Job
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Analyzes the job description via Qwen3 and saves the requisition in
            PostgreSQL.
          </p>

          <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="job-title"
                className="block text-xs font-medium text-slate-700"
              >
                Job Title (optional override)
              </label>
              <input
                id="job-title"
                type="text"
                value={titleOverride}
                onChange={(e) => setTitleOverride(e.target.value)}
                placeholder="e.g. Senior Generative AI Engineer"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="job-desc"
                className="block text-xs font-medium text-slate-700"
              >
                Job Description
              </label>
              <textarea
                id="job-desc"
                rows={7}
                required
                minLength={20}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste required skills, preferred skills, responsibilities, and experience expectations (minimum 20 characters)..."
                className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 outline-none focus:border-blue-500"
              />
            </div>

            {createMutation.isError && (
              <ErrorState message={getApiErrorMessage(createMutation.error)} />
            )}

            <button
              type="submit"
              disabled={
                createMutation.isPending || jobDescription.trim().length < 20
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {createMutation.isPending ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <Plus size={14} />
              )}
              {createMutation.isPending
                ? "Analyzing & Saving Job..."
                : "Analyze & Create Job"}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Saved Jobs ({jobs.length})
            </h4>

            {jobsQuery.isLoading ? (
              <LoadingSpinner label="Loading jobs..." />
            ) : jobs.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No jobs created yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {jobs.map((job) => {
                  const active = selectedJob?.id === job.id;
                  return (
                    <li key={job.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedJobId(job.id);
                          setSearchResult(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border p-3 text-left transition ${
                          active
                            ? "border-[#2563EB] bg-blue-50/50"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {job.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {job.criteria.required_skills.length} required ·{" "}
                            {formatDateTime(job.created_at)}
                          </p>
                        </div>
                        <StatusBadge status={job.status} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          {!selectedJob ? (
            <EmptyState
              icon={BriefcaseBusiness}
              title="Select or create a job"
              description="Extracted skills, experience expectations, hybrid candidate matches, and workflow actions appear here."
            />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {selectedJob.title}
                    </h3>
                    <select
                      aria-label="Job status"
                      value={selectedJob.status}
                      disabled={statusMutation.isPending}
                      onChange={(e) =>
                        statusMutation.mutate({
                          jobId: selectedJob.id,
                          status: e.target.value as
                            | "active"
                            | "paused"
                            | "closed",
                        })
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 outline-none"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedJob.criteria.role_summary}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      previewSearchMutation.mutate(selectedJob.description)
                    }
                    disabled={previewSearchMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {previewSearchMutation.isPending ? (
                      <LoaderCircle size={13} className="animate-spin" />
                    ) : (
                      <Search size={13} />
                    )}
                    Preview Hybrid Match
                  </button>

                  <button
                    type="button"
                    onClick={() => startWorkflowMutation.mutate(selectedJob)}
                    disabled={startWorkflowMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {startWorkflowMutation.isPending ? (
                      <LoaderCircle size={13} className="animate-spin" />
                    ) : (
                      <GitBranch size={13} />
                    )}
                    Start Workflow
                  </button>
                </div>
              </div>

              {startWorkflowMutation.isError && (
                <ErrorState
                  message={getApiErrorMessage(startWorkflowMutation.error)}
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Required Skills
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedJob.criteria.required_skills.map((skill) => (
                      <StatusBadge
                        key={skill.name}
                        status="required"
                        label={skill.name}
                      />
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 p-3.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Preferred Skills
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedJob.criteria.preferred_skills.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        None specified
                      </span>
                    ) : (
                      selectedJob.criteria.preferred_skills.map((skill) => (
                        <StatusBadge
                          key={skill.name}
                          status="neutral"
                          label={skill.name}
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <Info size={15} className="mt-0.5 shrink-0 text-blue-600" />
                <div>
                  Experience expectation:{" "}
                  <strong className="text-slate-900">
                    {selectedJob.criteria.minimum_experience_years !== null
                      ? `${selectedJob.criteria.minimum_experience_years}+ years`
                      : "Not specified"}
                  </strong>{" "}
                  ({selectedJob.criteria.experience_is_strict
                    ? "Strict JD requirement"
                    : "Guideline pending HR confirmation"}).
                </div>
              </div>

              {searchResult && (
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Hybrid Retrieval Candidates ({searchResult.candidate_count})
                  </h4>
                  <div className="space-y-2.5">
                    {searchResult.candidates.map((cand) => (
                      <div
                        key={cand.candidate_id}
                        className="rounded-lg border border-slate-200 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {cand.filename}
                          </span>
                          <span className="font-medium text-[#2563EB]">
                            Score: {cand.retrieval_score.toFixed(3)}
                          </span>
                        </div>
                        {cand.evidence[0] && (
                          <p className="mt-1.5 line-clamp-2 text-slate-600">
                            “{cand.evidence[0].text}”
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
