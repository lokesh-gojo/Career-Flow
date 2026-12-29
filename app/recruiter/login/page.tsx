"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Briefcase, EyeOff, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { recruiterLogin } from "@/lib/api";

function safeNext(next: string | null): string {
  // Only allow same-site recruiter paths, never an external redirect.
  return next && next.startsWith("/recruiter/") && !next.startsWith("//")
    ? next
    : "/recruiter/dashboard";
}

function LoginForm() {
  const searchParams = useSearchParams();
  const [reviewer, setReviewer] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await recruiterLogin(password, reviewer);
      // Full navigation so the router doesn't reuse its cached login redirect.
      window.location.assign(safeNext(searchParams.get("next")));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md p-6 sm:p-8">
      <div className="flex items-center justify-between gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1E3A8A]">
          <Briefcase className="h-5 w-5" />
        </div>
        <Badge variant="indigo">RBAC Protected</Badge>
      </div>
      <h1 className="mt-4 text-xl font-bold text-[#0F172A]">Recruiter sign-in</h1>
      <p className="mt-1 text-sm text-[#475569]">
        The shortlist, candidate briefs, rubric builder and fairness audit are
        limited to recruiters and LMS instructors.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-medium text-[#334155]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
          Signed HTTP-only Cookie
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-medium text-[#334155]">
          <EyeOff className="h-3.5 w-3.5 text-[#1E3A8A]" />
          Proxy-Blind Ready
        </span>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="recruiter-reviewer" className="text-sm font-medium text-[#111827]">
            Reviewer name or email (for audit trail)
          </label>
          <Input
            id="recruiter-reviewer"
            type="text"
            autoComplete="username"
            placeholder="e.g., ananya.sharma@company.com"
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value)}
            className="mt-1.5"
          />
        </div>
        <div>
          <label htmlFor="recruiter-password" className="text-sm font-medium text-[#111827]">
            Recruiter password
          </label>
          <Input
            id="recruiter-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "recruiter-login-error" : undefined}
            className="mt-1.5"
            required
          />
        </div>
        {error && (
          <p id="recruiter-login-error" role="alert" className="text-xs font-medium text-[#DC2626]">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={submitting || !password}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
          Sign in
        </Button>
      </form>

      {process.env.NODE_ENV !== "production" && (
        <p className="mt-5 rounded-lg bg-gray-50 px-3 py-2 text-xs text-[#6B7280]">
          Local development: the password is <code className="font-mono">recruiter-demo</code>{" "}
          unless <code className="font-mono">RECRUITER_PASSWORD</code> is set.
        </p>
      )}
    </Card>
  );
}

export default function RecruiterLoginPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
