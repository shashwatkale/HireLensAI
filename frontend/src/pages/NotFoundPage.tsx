import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8FC] px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
        404 Error
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The workspace route you requested does not exist.
      </p>

      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
      >
        <ArrowLeft size={15} />
        Back to Dashboard
      </Link>
    </div>
  );
}
