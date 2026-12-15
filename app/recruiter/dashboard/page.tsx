"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  EyeOff,
  Scale,
  Search,
  ShieldAlert,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DemoDataNotice, SimulatedBadge } from "@/components/shared/simulated-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePortal } from "@/components/shared/portal-provider";
import type { CandidateBand } from "@/lib/types";

export default function RecruiterDashboardPage() {
  const { candidates, proxyBlind, setProxyBlind, toast } = usePortal();
  const [bandFilter, setBandFilter] = useState<"all" | CandidateBand>("all");
  const [query, setQuery] = useState("");

  const kpis = useMemo(() => {
    const total = candidates.length;
    const topBand = candidates.filter((c) => c.band === "top_band").length;
    const humanReview = candidates.filter(
      (c) => c.abstention_flag || c.band === "human_review"
    ).length;
    const savedHours = (total * 3.6).toFixed(1);
    return {
      total,
      topBand,
      humanReview,
      timeSaved: `${savedHours} hrs`,
      adverseImpact: "0.82 — Pass",
    };
  }, [candidates]);

  const filtered = useMemo(() => {
    return candidates.filter((c) => {
      const matchesBand = bandFilter === "all" || c.band === bandFilter;
      const needle = query.trim().toLowerCase();
      if (!needle) return matchesBand;
      const haystack = proxyBlind
        ? `${c.blind_label} ${c.applicant_id} ${c.role_track}`.toLowerCase()
        : `${c.full_name} ${c.blind_label} ${c.applicant_id} ${c.college} ${c.role_track}`.toLowerCase();
      return matchesBand && haystack.includes(needle);
    });
  }, [candidates, bandFilter, query, proxyBlind]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header + Proxy-Blind Toggle */}
      <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <Badge variant="indigo">Recruiter / LMS Instructor Workspace</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
            Shortlist &amp; 3-Band Evidence Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Evidence-first evaluation with explicit abstention for thin
            submissions and human-in-the-loop risk review.
          </p>
        </div>

        {/* Proxy-Blind Review Toggle */}
        <div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-xs">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1E3A8A]">
            <EyeOff className="h-4 w-4" />
          </div>
          <div className="mr-2">
            <p className="text-xs font-semibold text-[#111827]">
              Proxy-Blind Review
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {proxyBlind
                ? "Names, colleges & gaps masked"
                : "Showing full identity details"}
            </p>
          </div>
          <Switch
            checked={proxyBlind}
            onCheckedChange={(checked) => {
              setProxyBlind(checked);
              toast({
                title: checked
                  ? "Proxy-Blind Review enabled"
                  : "Proxy-Blind Review disabled",
                description: checked
                  ? "Candidate names, colleges, and resume gaps are now masked."
                  : "Full candidate identity details are visible.",
                variant: "info",
              });
            }}
            aria-label="Toggle Proxy-Blind Review"
          />
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#6B7280]">
            <span>Total Applicants</span>
            <Users className="h-4 w-4 text-[#1E3A8A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#111827]">
            {kpis.total}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">Cohort 2026 Active</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#6B7280]">
            <span>Auto-Shortlisted</span>
            <CheckCircle2 className="h-4 w-4 text-[#059669]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#059669]">
            {kpis.topBand}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">Top Evidence Band</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#6B7280]">
            <span>Needs Human Review</span>
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#D97706]">
            {kpis.humanReview}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Abstained (Insufficient Proof)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#6B7280]">
            <span>Screening Time Saved</span>
            <Clock className="h-4 w-4 text-[#1E3A8A]" />
          </div>
          <SimulatedBadge className="mt-1" title="Estimated from sample data, not measured." />
          <p className="mt-2 text-2xl font-bold text-[#111827]">
            {kpis.timeSaved}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Via 60s STAR cited briefs
          </p>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40 p-5">
          <div className="flex items-center justify-between text-xs text-[#059669]">
            <span className="font-semibold">Adverse Impact Ratio</span>
            <Scale className="h-4 w-4" />
          </div>
          <SimulatedBadge className="mt-1" title="Sample cohort data, not computed from real applicant outcomes." />
          <p className="mt-2 text-xl font-bold text-[#059669]">
            {kpis.adverseImpact}
          </p>
          <p className="mt-1 text-[11px] text-[#065F46]">
            Threshold ≥ 0.80 compliant
          </p>
        </Card>
      </div>

      {/* Filterable 3-Band Candidate Table */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <CardTitle>Candidate Evaluation Bands</CardTitle>
              <CardDescription>
                Zero emotion or gaze scoring. Thin submissions abstain cleanly
                for human review.
              </CardDescription>
            </div>
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  proxyBlind
                    ? "Search Candidate #ID..."
                    : "Search name, ID, or college..."
                }
                className="pl-9"
              />
            </div>
          </div>

          <DemoDataNotice>
            Evidence scores and bands are produced by a placeholder formula, not by AI
            grading of the submitted work. Use them to try the workflow, not to make
            hiring decisions.
          </DemoDataNotice>
          <Tabs
            value={bandFilter}
            onValueChange={(v) => setBandFilter(v as "all" | CandidateBand)}
          >
            <TabsList>
              <TabsTrigger value="all">All ({candidates.length})</TabsTrigger>
              <TabsTrigger value="top_band">
                Top Band (Shortlist)
              </TabsTrigger>
              <TabsTrigger value="human_review">
                Human Review (Insufficient Evidence)
              </TabsTrigger>
              <TabsTrigger value="below_cutoff">Below Cutoff</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent>
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] p-10 text-center">
              <p className="text-sm font-semibold text-[#111827]">
                No candidates match this filter
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Try clearing the search box or switching evaluation band tabs.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                    <th className="py-3 pr-4">Candidate ID / Name</th>
                    <th className="py-3 pr-4">Evidence Score</th>
                    <th className="py-3 pr-4">Personal Action (&quot;I&quot; vs &quot;we&quot;)</th>
                    <th className="py-3 pr-4">Risk Signals</th>
                    <th className="py-3 pr-4">Stage Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filtered.map((c) => (
                    <tr key={c.applicant_id} className="hover:bg-gray-50/60">
                      <td className="py-4 pr-4">
                        <div className="font-semibold text-[#111827]">
                          {proxyBlind ? c.blind_label : c.full_name}
                        </div>
                        <div className="text-xs text-[#6B7280]">
                          {proxyBlind
                            ? `${c.applicant_id} • College & Gap Masked`
                            : `${c.applicant_id} • ${c.college}`}
                        </div>
                        {!proxyBlind && c.resume_gap_note && (
                          <span className="mt-1 inline-block rounded bg-gray-100 px-2 py-0.5 text-[10px] text-[#6B7280]">
                            Timeline Note: {c.resume_gap_note}
                          </span>
                        )}
                      </td>

                      <td className="py-4 pr-4">
                        {c.abstention_flag || c.evidence_score === null ? (
                          <Badge variant="amber">
                            <AlertTriangle className="h-3 w-3" />
                            Insufficient Evidence (Abstained)
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-base font-bold ${
                                c.band === "top_band"
                                  ? "text-[#059669]"
                                  : "text-[#DC2626]"
                              }`}
                            >
                              {c.evidence_score}/100
                            </span>
                            <Badge
                              variant={
                                c.band === "top_band" ? "emerald" : "rose"
                              }
                            >
                              {c.band === "top_band"
                                ? "Top Band"
                                : "Below Cutoff"}
                            </Badge>
                          </div>
                        )}
                      </td>

                      <td className="py-4 pr-4">
                        <div className="text-xs font-semibold text-[#111827]">
                          &quot;I&quot;: {c.personal_action_signal.i_count} vs
                          &quot;we&quot;: {c.personal_action_signal.we_count}
                        </div>
                        <div className="mt-0.5 text-xs text-[#6B7280]">
                          {c.personal_action_signal.ownership_label}
                        </div>
                      </td>

                      <td className="py-4 pr-4">
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-[#111827]">
                            Similarity: {c.risk_signals.code_similarity_pct}%
                          </span>
                          <Badge
                            variant={
                              c.risk_signals.speech_screen_consistency ===
                              "Consistent"
                                ? "emerald"
                                : c.risk_signals.speech_screen_consistency ===
                                  "Minor Gap"
                                ? "amber"
                                : "rose"
                            }
                          >
                            <ShieldAlert className="h-3 w-3" />
                            {c.risk_signals.speech_screen_consistency}
                          </Badge>
                        </div>
                      </td>

                      <td className="py-4 pr-4">
                        <span className="text-xs font-medium text-[#111827]">
                          {c.stage_status}
                        </span>
                      </td>

                      <td className="py-4 text-right">
                        <Button asChild size="sm" variant="indigo">
                          <Link href={`/recruiter/candidates/${c.applicant_id}`}>
                            Inspect 60s Brief
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
