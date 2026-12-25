import { Bell, LogOut, Menu, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/authContext";
import { useBackendHealth } from "../../hooks/useHealth";
import { useTrackedWorkflows } from "../../hooks/useTrackedWorkflows";

interface HeaderProps {
  onOpenMobileNav: () => void;
}

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/jobs")) return "Jobs";
  if (pathname.startsWith("/workflows")) return "Workflows";
  if (pathname.startsWith("/candidates/")) return "Candidate Evaluation";
  if (pathname.startsWith("/candidates")) return "Candidates";
  if (pathname.startsWith("/shortlisted")) return "Shortlisted";
  if (pathname.startsWith("/interviews")) return "Interviews";
  if (pathname.startsWith("/reviews")) return "HR Reviews";
  return "Workspace";
}

export default function Header({ onOpenMobileNav }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { data, isLoading, isError } = useBackendHealth();
  const { records } = useTrackedWorkflows();

  const [query, setQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const pendingAlerts = records.filter((record) => {
    const status = record.snapshot?.status;
    return (
      status === "awaiting_criteria_approval" ||
      status === "awaiting_human_review" ||
      status === "validation_failed"
    );
  });

  let statusLabel = "Checking API";
  let statusStyles = "border-slate-200 bg-slate-100 text-slate-600";
  let dotColor = "bg-slate-400";

  if (isError) {
    statusLabel = "API Offline";
    statusStyles = "border-red-200 bg-red-50 text-red-700";
    dotColor = "bg-red-500";
  } else if (!isLoading && data?.status === "healthy") {
    statusLabel = "API Connected";
    statusStyles = "border-emerald-200 bg-emerald-50 text-emerald-700";
    dotColor = "bg-emerald-500";
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    navigate(`/candidates?q=${encodeURIComponent(trimmed)}`);
  }

  const initials = (user?.full_name ?? "HR")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu size={18} />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-slate-500 sm:inline">HireLens AI</span>
          <span className="hidden text-slate-300 sm:inline">/</span>
          <span className="truncate font-medium text-slate-900">
            {getBreadcrumbLabel(location.pathname)}
          </span>
        </nav>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyles}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
          <span className="hidden sm:inline">{statusLabel}</span>
          <span className="sm:hidden">
            {isError ? "Offline" : data?.status === "healthy" ? "Live" : "..."}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-3">
        <form
          onSubmit={handleSearch}
          className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-blue-500 focus-within:bg-white md:flex"
        >
          <Search size={15} className="text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search candidates..."
            aria-label="Search candidates"
            className="w-44 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 lg:w-56"
          />
        </form>

        <div className="relative">
          <button
            type="button"
            aria-label="Workflow notifications"
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <Bell size={18} />
            {pendingAlerts.length > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#2563EB]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Action Required
              </p>
              {pendingAlerts.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No tracked workflows awaiting HR action.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {pendingAlerts.map((item) => (
                    <li key={item.meta.threadId}>
                      <Link
                        to="/reviews"
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-lg border border-slate-100 bg-slate-50 p-2 text-xs hover:border-blue-200 hover:bg-blue-50/50"
                      >
                        <p className="font-medium text-slate-900">
                          {item.meta.jobTitle}
                        </p>
                        <p className="mt-0.5 text-slate-500">
                          {item.snapshot?.status.replaceAll("_", " ")}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
          <div
            title={user?.email ?? "HR Workspace"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700"
          >
            {initials}
          </div>
          <div className="hidden text-right xl:block">
            <p className="text-xs font-medium text-slate-800">
              {user?.full_name ?? "HR Admin"}
            </p>
            <p className="text-[11px] text-slate-400">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
