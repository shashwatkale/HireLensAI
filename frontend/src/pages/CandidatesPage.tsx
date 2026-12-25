import { useQuery } from "@tanstack/react-query";
import { FileSearch, Search, Upload, Users } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getApiErrorMessage } from "../api/client";
import { listCandidates, searchCandidates } from "../api/resumes";
import CandidateCard from "../components/candidates/CandidateCard";
import FileUpload from "../components/resumes/FileUpload";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import SearchInput from "../components/ui/SearchInput";
import StatusBadge from "../components/ui/StatusBadge";

export default function CandidatesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const submittedQuery = (searchParams.get("q") ?? "").trim();

  const [showUpload, setShowUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState(submittedQuery);
  const [profileFilter, setProfileFilter] = useState("");

  const candidatesQuery = useQuery({
    queryKey: ["candidates"],
    queryFn: listCandidates,
  });

  const chunkSearchQuery = useQuery({
    queryKey: ["candidate-search", submittedQuery],
    queryFn: () => searchCandidates(submittedQuery, 8),
    enabled: submittedQuery.length > 0,
  });

  const filenameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const candidate of candidatesQuery.data ?? []) {
      map.set(candidate.candidate_id, candidate.filename);
    }
    return map;
  }, [candidatesQuery.data]);

  const filteredCandidates = useMemo(() => {
    const list = candidatesQuery.data ?? [];
    const term = profileFilter.trim().toLowerCase();
    if (!term) return list;
    return list.filter(
      (item) =>
        item.filename.toLowerCase().includes(term) ||
        (item.full_name?.toLowerCase().includes(term) ?? false) ||
        (item.headline?.toLowerCase().includes(term) ?? false) ||
        item.candidate_id.toLowerCase().includes(term) ||
        item.skills.some((skill) => skill.toLowerCase().includes(term)),
    );
  }, [candidatesQuery.data, profileFilter]);

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidates"
        description="Upload resumes, search indexed evidence passages, and inspect extracted candidate profiles."
        action={
          <button
            type="button"
            onClick={() => setShowUpload((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
          >
            <Upload size={15} />
            {showUpload ? "Hide Uploader" : "Upload Resumes"}
          </button>
        }
      />

      {showUpload && <FileUpload />}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Semantic Resume Search
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Search Qdrant resume chunks using Qwen3 embeddings.
            </p>
          </div>
          {submittedQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchParams({});
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Clear results
            </button>
          )}
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-3 flex flex-col gap-2.5 sm:flex-row"
        >
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="e.g. Built RAG pipelines with Python, LangChain, and Qdrant"
            ariaLabel="Semantic resume search query"
            className="flex-1"
          />
          <button
            type="submit"
            disabled={!searchQuery.trim() || chunkSearchQuery.isFetching}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search size={14} />
            Search Passages
          </button>
        </form>

        {chunkSearchQuery.isLoading && (
          <LoadingSpinner label="Searching indexed resume chunks..." />
        )}

        {chunkSearchQuery.isError && (
          <div className="mt-4">
            <ErrorState
              title="Search failed"
              message={getApiErrorMessage(chunkSearchQuery.error)}
              onRetry={() => chunkSearchQuery.refetch()}
            />
          </div>
        )}

        {chunkSearchQuery.data && chunkSearchQuery.data.results.length === 0 && (
          <div className="mt-4">
            <EmptyState
              icon={FileSearch}
              title="No matching passages found"
              description="Try broader skill keywords or upload additional candidate resumes."
            />
          </div>
        )}

        {chunkSearchQuery.data && chunkSearchQuery.data.results.length > 0 && (
          <div className="mt-4 space-y-2.5">
            <p className="text-xs font-medium text-slate-500">
              {chunkSearchQuery.data.results.length} matching passage(s) for “
              {chunkSearchQuery.data.query}”
            </p>
            <div className="grid gap-2.5 lg:grid-cols-2">
              {chunkSearchQuery.data.results.map((hit, idx) => {
                const filename =
                  filenameById.get(hit.candidate_id) ?? hit.candidate_id;
                return (
                  <div
                    key={`${hit.candidate_id}-${idx}`}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          to={`/candidates/${hit.candidate_id}`}
                          className="font-semibold text-[#2563EB] hover:underline"
                        >
                          {filename}
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge
                            status={hit.section ?? "general"}
                            variant="neutral"
                          />
                          {hit.page_number !== null && (
                            <span className="text-slate-500">
                              p.{hit.page_number}
                            </span>
                          )}
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700">
                            {hit.score.toFixed(3)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-slate-700">
                        {hit.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#2563EB]" />
            <h3 className="text-base font-semibold text-slate-900">
              Uploaded Candidate Profiles
            </h3>
            {candidatesQuery.data && (
              <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {candidatesQuery.data.length}
              </span>
            )}
          </div>

          {(candidatesQuery.data?.length ?? 0) > 0 && (
            <SearchInput
              value={profileFilter}
              onChange={setProfileFilter}
              placeholder="Filter by filename or skill..."
              ariaLabel="Filter candidate profiles"
              className="w-full sm:w-64"
            />
          )}
        </div>

        {candidatesQuery.isLoading && (
          <LoadingSpinner label="Loading candidate profiles..." />
        )}

        {candidatesQuery.isError && (
          <ErrorState
            title="Could not load candidates"
            message={getApiErrorMessage(candidatesQuery.error)}
            onRetry={() => candidatesQuery.refetch()}
          />
        )}

        {candidatesQuery.data && candidatesQuery.data.length === 0 && (
          <EmptyState
            icon={Users}
            title="No candidate profiles yet"
            description="Upload PDF or DOCX resumes to extract structured skills and index evidence passages."
            action={
              <button
                type="button"
                onClick={() => setShowUpload(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Upload size={14} />
                Upload Resumes
              </button>
            }
          />
        )}

        {candidatesQuery.data &&
          candidatesQuery.data.length > 0 &&
          filteredCandidates.length === 0 && (
            <EmptyState
              icon={Users}
              title="No profiles match your filter"
              description={`No candidates matched “${profileFilter}”.`}
            />
          )}

        {filteredCandidates.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredCandidates.map((candidate) => (
              <CandidateCard
                key={candidate.candidate_id}
                candidate={candidate}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
