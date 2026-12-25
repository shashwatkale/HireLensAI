import { LoaderCircle } from "lucide-react";

interface LoadingSpinnerProps {
  label?: string;
}

export default function LoadingSpinner({
  label = "Loading...",
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      className="flex min-h-32 items-center justify-center gap-2.5 text-sm text-slate-500"
    >
      <LoaderCircle className="animate-spin text-blue-600" size={18} />
      <span>{label}</span>
    </div>
  );
}
