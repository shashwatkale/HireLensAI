import { Check } from "lucide-react";

import StatusBadge from "../ui/StatusBadge";

const STAGES = [
  { key: "criteria", label: "Criteria Approval" },
  { key: "evaluation", label: "Evidence & Evaluation" },
  { key: "review", label: "Human Review" },
  { key: "report", label: "Final Report" },
];

function getActiveStageIndex(status: string): number {
  switch (status) {
    case "awaiting_criteria_approval":
    case "criteria_rejected":
      return 0;
    case "criteria_approved":
    case "candidates_retrieved":
    case "evidence_collected":
    case "evaluations_generated":
    case "evidence_refresh_requested":
    case "validation_failed":
      return 1;
    case "awaiting_human_review":
    case "report_rejected":
    case "review_limit_reached":
      return 2;
    case "report_approved":
    case "completed":
      return 3;
    default:
      return 0;
  }
}

interface WorkflowStatusProps {
  threadId: string;
  status: string;
}

export default function WorkflowStatus({
  threadId,
  status,
}: WorkflowStatusProps) {
  const activeIndex = getActiveStageIndex(status);
  const isCompleted = status === "completed";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Workflow Thread</p>
          <p className="mt-0.5 font-mono text-xs text-slate-800">{threadId}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-4">
        {STAGES.map((stage, index) => {
          const done = isCompleted || index < activeIndex;
          const current = !isCompleted && index === activeIndex;

          return (
            <li
              key={stage.key}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                done
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : current
                    ? "border-blue-300 bg-blue-50 text-blue-900 font-semibold"
                    : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  done
                    ? "bg-emerald-600 text-white"
                    : current
                      ? "bg-[#2563EB] text-white"
                      : "bg-slate-200 text-slate-600"
                }`}
              >
                {done ? <Check size={12} /> : index + 1}
              </span>
              <span className="truncate">{stage.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
