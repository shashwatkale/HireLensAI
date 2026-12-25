import { formatWorkflowStatusLabel } from "../../lib/formatters";

type BadgeVariant = "neutral" | "info" | "success" | "warning" | "error";

interface StatusBadgeProps {
  status: string;
  label?: string;
  variant?: BadgeVariant;
}

const variantMap: Record<BadgeVariant, string> = {
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  info: "border-blue-200 bg-blue-50 text-blue-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  error: "border-red-200 bg-red-50 text-red-700",
};

function inferVariant(status: string): BadgeVariant {
  const normalized = status.toLowerCase();
  if (
    normalized === "completed" ||
    normalized === "demonstrated" ||
    normalized === "healthy" ||
    normalized === "approved" ||
    normalized === "report_approved" ||
    normalized === "criteria_approved" ||
    normalized === "shortlisted" ||
    normalized === "extracted" ||
    normalized === "active" ||
    normalized === "authorized" ||
    normalized === "response_received"
  ) {
    return "success";
  }
  if (
    normalized === "partially_demonstrated" ||
    normalized === "paused" ||
    normalized === "awaiting_criteria_approval" ||
    normalized === "awaiting_human_review" ||
    normalized === "evidence_refresh_requested" ||
    normalized === "pending" ||
    normalized === "partial" ||
    normalized === "manual_entry" ||
    normalized === "follow_up_required" ||
    normalized === "rescheduled" ||
    normalized === "draft"
  ) {
    return "warning";
  }
  if (
    normalized === "failed" ||
    normalized === "indexing_failed" ||
    normalized === "validation_failed" ||
    normalized === "unverified" ||
    normalized === "criteria_rejected" ||
    normalized === "report_rejected" ||
    normalized === "rejected" ||
    normalized === "unavailable" ||
    normalized === "cancelled" ||
    normalized === "no_response" ||
    normalized === "closed" ||
    normalized === "offline" ||
    normalized === "error"
  ) {
    return "error";
  }
  if (
    normalized === "in_progress" ||
    normalized === "candidates_retrieved" ||
    normalized === "evidence_collected" ||
    normalized === "evaluations_generated" ||
    normalized === "required" ||
    normalized === "scheduled" ||
    normalized === "contacted" ||
    normalized === "video"
  ) {
    return "info";
  }
  return "neutral";
}

export default function StatusBadge({
  status,
  label,
  variant,
}: StatusBadgeProps) {
  const resolvedVariant = variant ?? inferVariant(status);
  const text = label ?? formatWorkflowStatusLabel(status);

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${variantMap[resolvedVariant]}`}
    >
      {text}
    </span>
  );
}
