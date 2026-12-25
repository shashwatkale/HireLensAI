import { useMutation } from "@tanstack/react-query";
import { Bot, LoaderCircle, Lock, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { getApiErrorMessage } from "../api/client";
import ErrorState from "../components/ui/ErrorState";
import { useAuth } from "../hooks/authContext";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("hr@hirelens.local");
  const [password, setPassword] = useState("");

  const loginMutation = useMutation({
    mutationFn: () => login(email.trim(), password),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) return;
    loginMutation.mutate();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8FC] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#080E20] text-white">
            <Bot size={20} />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              HireLens AI
            </h1>
            <p className="text-xs text-slate-500">
              Recruitment Operations &amp; Evidence Workspace
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-800">
          <div className="flex items-start gap-2">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-blue-600" />
            <p>
              Sign in with your authorized HR account. Candidate contact
              information is access-controlled and unlocked only after explicit
              HR shortlisting.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="hr-email"
              className="block text-xs font-medium text-slate-700"
            >
              HR Email
            </label>
            <input
              id="hr-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="hr@hirelens.local"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="hr-password"
              className="block text-xs font-medium text-slate-700"
            >
              Password
            </label>
            <input
              id="hr-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter password"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
            />
          </div>

          {loginMutation.isError && (
            <ErrorState message={getApiErrorMessage(loginMutation.error)} />
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Lock size={15} />
            )}
            {loginMutation.isPending ? "Signing in..." : "Sign in to Workspace"}
          </button>
        </form>

        <p className="mt-5 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-400">
          Development seeded account: <code className="text-slate-600">hr@hirelens.local</code>
        </p>
      </div>
    </div>
  );
}
