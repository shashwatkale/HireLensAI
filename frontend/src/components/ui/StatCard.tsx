import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "error";
  to?: string;
  actionLabel?: string;
}

const toneClasses: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-blue-50 text-[#2563EB]",
  success: "bg-emerald-50 text-emerald-600",
  warning: "bg-amber-50 text-amber-600",
  error: "bg-red-50 text-red-600",
};

export default function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "default",
  to,
  actionLabel,
}: StatCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {value}
          </p>
        </div>

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${toneClasses[tone]}`}
        >
          <Icon size={18} />
        </div>
      </div>

      {(sublabel || to) && (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <span className="truncate text-slate-500">{sublabel ?? ""}</span>
          {to && (
            <Link
              to={to}
              className="shrink-0 font-medium text-[#2563EB] hover:text-blue-700"
            >
              {actionLabel ?? "Open"} →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
