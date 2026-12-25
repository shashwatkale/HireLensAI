import {
  Bot,
  BriefcaseBusiness,
  CalendarClock,
  ClipboardCheck,
  GitBranch,
  LayoutDashboard,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import { useAuth } from "../../hooks/authContext";

const primaryNavigation = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard },
  { label: "Jobs", path: "/jobs", icon: BriefcaseBusiness },
  { label: "Candidates", path: "/candidates", icon: Users },
  { label: "Shortlisted", path: "/shortlisted", icon: UserCheck },
  { label: "Interviews", path: "/interviews", icon: CalendarClock },
];

const advancedNavigation = [
  { label: "Workflows", path: "/workflows", icon: GitBranch },
  { label: "HR Reviews", path: "/reviews", icon: ClipboardCheck },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user } = useAuth();
  const initials = (user?.full_name ?? "HR")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarBody = (
    <div className="flex h-full w-[260px] flex-col bg-[#080E20] text-slate-300">
      <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <Bot size={20} />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-white">
              HireLens AI
            </h1>
            <p className="text-[11px] text-slate-400">
              Recruitment Operations
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>

        <nav aria-label="Primary navigation" className="space-y-1">
          {primaryNavigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-[#2563EB] text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <p className="mb-2 mt-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Pipeline &amp; Audit
        </p>
        <nav aria-label="Pipeline navigation" className="space-y-1">
          {advancedNavigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition ${
                  isActive
                    ? "bg-white/10 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-xs font-semibold text-blue-300">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">
              {user?.full_name ?? "HR Workspace"}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {user?.role ?? "hr_admin"} · Qwen3 + Qdrant
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/60"
          />
          <aside className="relative z-10 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
