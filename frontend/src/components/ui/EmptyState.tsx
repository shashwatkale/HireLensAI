import type { LucideIcon } from "lucide-react";
import { isValidElement, type ReactNode } from "react";

interface EmptyStateProps {
  icon?: LucideIcon | ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export default function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  let renderedIcon: ReactNode = null;
  if (icon) {
    if (isValidElement(icon) || typeof icon === "string" || typeof icon === "number") {
      renderedIcon = icon;
    } else {
      const IconComponent = icon as LucideIcon;
      renderedIcon = <IconComponent size={20} />;
    }
  }

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      {renderedIcon && (
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          {renderedIcon}
        </div>
      )}
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
