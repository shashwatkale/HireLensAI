import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import type {
  CandidateScorecard,
  ScorecardCriterion,
} from "../../types/api";
import StatusBadge from "../ui/StatusBadge";
import EvidenceCard from "./EvidenceCard";

interface CriterionGroupProps {
  title: string;
  criteria: ScorecardCriterion[];
}

function CriterionGroup({ title, criteria }: CriterionGroupProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  if (criteria.length === 0) {
    return (
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </h4>
        <p className="mt-2 text-xs text-slate-400">None configured.</p>
      </div>
    );
  }

  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title} ({criteria.length})
      </h4>

      <div className="mt-2 space-y-2">
        {criteria.map((criterion) => {
          const isOpen = Boolean(expanded[criterion.criterion_id]);
          return (
            <div
              key={criterion.criterion_id}
              className="rounded-lg border border-slate-200 bg-white"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setExpanded((prev) => ({
                    ...prev,
                    [criterion.criterion_id]: !isOpen,
                  }))
                }
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {isOpen ? (
                    <ChevronDown size={15} className="shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight
                      size={15}
                      className="shrink-0 text-slate-400"
                    />
                  )}
                  <span className="truncate text-sm font-medium text-slate-900">
                    {criterion.criterion_name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={criterion.status} />
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {criterion.score}/3
                  </span>
                </div>
              </button>

              {isOpen && (
                <div className="space-y-3 border-t border-slate-100 px-4 py-3">
                  <p className="text-xs leading-relaxed text-slate-700">
                    {criterion.explanation}
                  </p>

                  {criterion.evidence.length > 0 ? (
                    <div className="space-y-2">
                      {criterion.evidence.map((citation) => (
                        <EvidenceCard
                          key={citation.evidence_id}
                          citation={citation}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      No verified passage citations attached.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ScorecardProps {
  scorecard: CandidateScorecard;
}

export default function Scorecard({ scorecard }: ScorecardProps) {
  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {scorecard.filename || scorecard.candidate_id}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-slate-400">
            {scorecard.candidate_id}
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs font-medium text-slate-500">
            Evidence-Match Index
          </p>
          <p className="text-2xl font-semibold text-[#2563EB]">
            {scorecard.evidence_match_score.toFixed(2)}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
          <p className="text-[11px] font-medium text-emerald-700">
            Demonstrated
          </p>
          <p className="text-lg font-semibold text-emerald-900">
            {scorecard.summary.demonstrated}
          </p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
          <p className="text-[11px] font-medium text-amber-700">Partial</p>
          <p className="text-lg font-semibold text-amber-900">
            {scorecard.summary.partially_demonstrated}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p className="text-[11px] font-medium text-slate-600">
            Not Demonstrated
          </p>
          <p className="text-lg font-semibold text-slate-900">
            {scorecard.summary.not_demonstrated}
          </p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2">
          <p className="text-[11px] font-medium text-red-700">Unverified</p>
          <p className="text-lg font-semibold text-red-900">
            {scorecard.summary.unverified}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
        <span>
          This evidence-match index is not a hiring probability or an autonomous
          recommendation. HR must inspect original resume passages before making
          employment decisions.
        </span>
      </div>

      <CriterionGroup
        title="Required Criteria"
        criteria={scorecard.required_criteria}
      />

      <CriterionGroup
        title="Preferred Criteria"
        criteria={scorecard.preferred_criteria}
      />
    </div>
  );
}
