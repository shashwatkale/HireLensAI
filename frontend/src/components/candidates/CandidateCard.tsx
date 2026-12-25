import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { formatShortId } from "../../lib/formatters";
import type { CandidateSummary } from "../../types/api";
import StatusBadge from "../ui/StatusBadge";

interface CandidateCardProps {
  candidate: CandidateSummary;
  threadId?: string;
}

export default function CandidateCard({
  candidate,
  threadId,
}: CandidateCardProps) {
  const detailPath = threadId
    ? `/candidates/${candidate.candidate_id}?threadId=${encodeURIComponent(threadId)}`
    : `/candidates/${candidate.candidate_id}`;

  const primaryName = candidate.full_name?.trim() || candidate.filename;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="truncate text-sm font-semibold text-slate-900">
              {primaryName}
            </h4>
            {candidate.headline && (
              <p className="truncate text-xs text-slate-500">
                {candidate.headline}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {candidate.shortlist_decision &&
              candidate.shortlist_decision !== "pending" && (
                <StatusBadge status={candidate.shortlist_decision} />
              )}
            <StatusBadge status={candidate.status} />
          </div>
        </div>

        <p
          title={`${candidate.filename} · ${candidate.candidate_id}`}
          className="mt-1 truncate font-mono text-[11px] text-slate-400"
        >
          {candidate.filename} · {formatShortId(candidate.candidate_id, 10)}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {candidate.skills.length === 0 ? (
            <span className="text-xs text-slate-400">
              No extracted skills listed
            </span>
          ) : (
            <>
              {candidate.skills.slice(0, 7).map((skill) => (
                <span
                  key={skill}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                >
                  {skill}
                </span>
              ))}
              {candidate.skills.length > 7 && (
                <span className="px-1 py-0.5 text-xs text-slate-400">
                  +{candidate.skills.length - 7}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
        <span className="text-slate-500">
          {candidate.experience_years !== null
            ? `${candidate.experience_years} yrs exp`
            : "Experience not stated"}
        </span>

        <Link
          to={detailPath}
          className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:text-blue-700"
        >
          View profile
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
