"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Columns3,
  Download,
  EyeOff,
  Kanban,
  LayoutList,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePortal } from "@/components/shared/portal-provider";
import { fetchFairnessAuditSnapshot } from "@/lib/api";
import type { CandidateBand, CandidateRecord, RecruiterDecision } from "@/lib/types";
import { cn } from "@/lib/utils";

function decisionBadge(decision: RecruiterDecision) {
  switch (decision) {
    case "shortlisted":
      return <Badge variant="emerald">Shortlisted</Badge>;
    case "more_evidence":
      return <Badge variant="amber">More Evidence</Badge>;
    case "rejected":
      return <Badge variant="rose">Rejected</Badge>;
    default:
      return <Badge variant="neutral">Pending Review</Badge>;
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Prevent spreadsheet formula injection (=, +, -, @, tab, CR)
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function RecruiterDashboardPage() {
  const { candidates, proxyBlind, setProxyBlind, toast } = usePortal();
  const [bandFilter, setBandFilter] = useState<"all" | CandidateBand>("all");
  const [decisionFilter, setDecisionFilter] = useState<"all" | RecruiterDecision>("all");
  const [trackFilter, setTrackFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [query, setQuery] = useState("");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [minImpactRatio, setMinImpactRatio] = useState<number>(0.82);

  useEffect(() => {
    let mounted = true;
    fetchFairnessAuditSnapshot(false)
      .then((snap) => {
        if (!mounted || !snap.cohorts?.length) return;
        const minRatio = Math.min(...snap.cohorts.map((c) => c.impact_ratio));
        if (Number.isFinite(minRatio)) setMinImpactRatio(minRatio);
      })
      .catch(() => {
        // Unauthenticated or transient network failure keeps baseline ratio
      });
    return () => {
      mounted = false;
    };
  }, []);

  const toggleCompare = (applicantId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(applicantId)) {
        return prev.filter((id) => id !== applicantId);
      }
      if (prev.length >= 3) {
        toast({
          title: "Compare limit reached",
          description: "Select up to 3 candidates for side-by-side comparison.",
          variant: "warning",
        });
        return prev;
      }
      return [...prev, applicantId];
    });
  };

  const comparedCandidates = useMemo(
    () => candidates.filter((c) => compareIds.includes(c.applicant_id)),
    [candidates, compareIds]
  );

  const roleTracks = useMemo(() => {
    const unique = new Set(candidates.map((c) => c.role_track).filter(Boolean));
    return Array.from(unique);
  }, [candidates]);

  const kpis = useMemo(() => {
    const total = candidates.length;
    const topBand = candidates.filter((c) => c.band === "top_band").length;
    const humanReview = candidates.filter(
      (c) => c.abstention_flag || c.band === "human_review"
    ).length;
    const reviewed = candidates.filter((c) => c.recruiter_decision !== "pending").length;
    const savedHours = (total * 3.6).toFixed(1);
    const impactPass = minImpactRatio >= 0.8;
    return {
      total,
      topBand,
      humanReview,
      reviewed,
      timeSaved: `${savedHours} hrs`,
      adverseImpact: `${minImpactRatio.toFixed(2)} — ${impactPass ? "Pass" : "Alert"}`,
      impactPass,
    };
  }, [candidates, minImpactRatio]);

  const filtered = useMemo(() => {
    return candidates.filter((c) => {
      const matchesBand = bandFilter === "all" || c.band === bandFilter;
      const matchesDecision =
        decisionFilter === "all" || c.recruiter_decision === decisionFilter;
      const matchesTrack =
        trackFilter === "all" || c.role_track === trackFilter;
      const needle = query.trim().toLowerCase();
      if (!needle) return matchesBand && matchesDecision && matchesTrack;
      const haystack = proxyBlind
        ? `${c.blind_label} ${c.applicant_id} ${c.role_track}`.toLowerCase()
        : `${c.full_name} ${c.blind_label} ${c.applicant_id} ${c.college} ${c.role_track}`.toLowerCase();
      return matchesBand && matchesDecision && matchesTrack && haystack.includes(needle);
    });
  }, [candidates, bandFilter, decisionFilter, trackFilter, query, proxyBlind]);

  const kanbanColumns: Array<{
    band: CandidateBand;
    title: string;
    subtitle: string;
    accentClass: string;
    items: CandidateRecord[];
  }> = useMemo(
    () => [
      {
        band: "top_band",
        title: "Top Band • Shortlist Ready",
        subtitle: "Verified proof-of-work & Step 4 ownership",
        accentClass: "border-t-emerald-500",
        items: filtered.filter((c) => c.band === "top_band"),
      },
      {
        band: "human_review",
        title: "Human Review • Abstained",
        subtitle: "Insufficient evidence or pending follow-ups",
        accentClass: "border-t-amber-500",
        items: filtered.filter((c) => c.band === "human_review"),
      },
      {
        band: "below_cutoff",
        title: "Below Cutoff • Coaching Active",
        subtitle: "Counterfactual gap guidance dispatched",
        accentClass: "border-t-rose-500",
        items: filtered.filter((c) => c.band === "below_cutoff"),
      },
    ],
    [filtered]
  );

  const exportCsv = () => {
    const headers = [
      "applicant_id",
      proxyBlind ? "blind_label" : "full_name",
      proxyBlind ? "identity_status" : "college",
      "role_track",
      "band",
      "evidence_score",
      "abstention_flag",
      "i_count",
      "we_count",
      "code_similarity_pct",
      "speech_screen_consistency",
      "recruiter_decision",
      "stage_status",
    ];

    const rows = filtered.map((c) => [
      c.applicant_id,
      proxyBlind ? c.blind_label : c.full_name,
      proxyBlind ? "Masked (Proxy-Blind)" : c.college,
      c.role_track,
      c.band,
      c.evidence_score ?? "ABSTAINED",
      c.abstention_flag ? "true" : "false",
      c.personal_action_signal.i_count,
      c.personal_action_signal.we_count,
      c.risk_signals.code_similarity_pct,
      c.risk_signals.speech_screen_consistency,
      c.recruiter_decision,
      c.stage_status,
    ]);

    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = proxyBlind
      ? "careerflow-shortlist-blind.csv"
      : "careerflow-shortlist.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast({
      title: "Shortlist CSV exported",
      description: `${filtered.length} candidate row(s) downloaded (${proxyBlind ? "Proxy-Blind redacted" : "full view"}).`,
      variant: "success",
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header + Governance Actions */}
      <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo">Recruiter / LMS Instructor Workspace</Badge>
            <Badge variant="emerald">
              <ShieldCheck className="h-3 w-3" />
              Zero Emotion Scoring
            </Badge>
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Shortlist &amp; 3-Band Evidence Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Evidence-first evaluation with explicit abstention for thin
            submissions and human-in-the-loop risk review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Proxy-Blind Review Toggle */}
          <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 shadow-xs">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1E3A8A]">
              <EyeOff className="h-4 w-4" />
            </div>
            <div className="mr-1">
              <p className="text-xs font-semibold text-[#0F172A]">
                Proxy-Blind Review
              </p>
              <p className="text-[11px] text-[#64748B]">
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

          <Button
            type="button"
            variant="outline"
            onClick={() => setCompareOpen(true)}
            disabled={compareIds.length < 2}
          >
            <Columns3 className="h-4 w-4" />
            Compare ({compareIds.length})
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={exportCsv}
            disabled={filtered.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Total Applicants</span>
            <Users className="h-4 w-4 text-[#1E3A8A]" />
          </div>
          <p className="tabular-nums-data mt-2 text-2xl font-bold text-[#0F172A]">
            {kpis.total}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {kpis.reviewed} reviewed by team
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Auto-Shortlisted</span>
            <CheckCircle2 className="h-4 w-4 text-[#059669]" />
          </div>
          <p className="tabular-nums-data mt-2 text-2xl font-bold text-[#059669]">
            {kpis.topBand}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">Top Evidence Band</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Needs Human Review</span>
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="tabular-nums-data mt-2 text-2xl font-bold text-[#D97706]">
            {kpis.humanReview}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Abstained (Insufficient Proof)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Screening Time Saved</span>
            <Clock className="h-4 w-4 text-[#1E3A8A]" />
          </div>
          <SimulatedBadge className="mt-1.5" title="Estimated from sample data, not measured." />
          <p className="tabular-nums-data mt-1.5 text-2xl font-bold text-[#0F172A]">
            {kpis.timeSaved}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Via 60s STAR cited briefs
          </p>
        </Card>

        <Card
          className={cn(
            "p-5",
            kpis.impactPass
              ? "border-emerald-200 bg-emerald-50/40"
              : "border-rose-200 bg-rose-50/40"
          )}
        >
          <div
            className={cn(
              "flex items-center justify-between text-xs",
              kpis.impactPass ? "text-[#059669]" : "text-[#DC2626]"
            )}
          >
            <span className="font-semibold">Adverse Impact Ratio</span>
            <Scale className="h-4 w-4" />
          </div>
          <SimulatedBadge className="mt-1.5" title="Sample cohort data, not computed from real applicant outcomes." />
          <p
            className={cn(
              "tabular-nums-data mt-1.5 text-xl font-bold",
              kpis.impactPass ? "text-[#059669]" : "text-[#DC2626]"
            )}
          >
            {kpis.adverseImpact}
          </p>
          <p
            className={cn(
              "mt-1 text-[11px]",
              kpis.impactPass ? "text-[#065F46]" : "text-[#991B1B]"
            )}
          >
            {kpis.impactPass ? "Threshold ≥ 0.80 compliant" : "Threshold < 0.80 drift detected"}
          </p>
        </Card>
      </div>

      {/* Filterable 3-Band Candidate Workspace */}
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

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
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

              <select
                aria-label="Filter by role track"
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="all">All Tracks</option>
                {roleTracks.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by decision"
                value={decisionFilter}
                onChange={(e) =>
                  setDecisionFilter(e.target.value as "all" | RecruiterDecision)
                }
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="all">All Decisions</option>
                <option value="pending">Pending Review</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="more_evidence">More Evidence</option>
                <option value="rejected">Rejected</option>
              </select>

              {/* Table vs 3-Band Kanban Switch */}
              <div
                role="group"
                aria-label="Layout view"
                className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    viewMode === "table"
                      ? "bg-white text-[#1E3A8A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("kanban")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    viewMode === "kanban"
                      ? "bg-white text-[#1E3A8A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  )}
                >
                  <Kanban className="h-3.5 w-3.5" />
                  Kanban
                </button>
              </div>
            </div>
          </div>

          <DemoDataNotice>
            Evidence scores and bands are produced by a placeholder formula, not by AI
            grading of the submitted work. Use them to try the workflow, not to make
            hiring decisions.
          </DemoDataNotice>

          {viewMode === "table" && (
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
          )}
        </CardHeader>

        <CardContent>
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] p-10 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">
                No candidates match this filter
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Try clearing the search box, track selector, or band filter.
              </p>
            </div>
          ) : viewMode === "kanban" ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {kanbanColumns.map((col) => (
                <div
                  key={col.band}
                  className={cn(
                    "flex flex-col rounded-2xl border border-[#E2E8F0] border-t-4 bg-[#F8FAFC] p-4",
                    col.accentClass
                  )}
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">
                        {col.title}
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        {col.subtitle}
                      </p>
                    </div>
                    <Badge variant="neutral" className="tabular-nums-data">
                      {col.items.length}
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    {col.items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white/60 p-4 text-center text-xs text-[#64748B]">
                        No candidates in this band
                      </div>
                    ) : (
                      col.items.map((c) => (
                        <div
                          key={c.applicant_id}
                          className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-2xs transition hover:border-[#1E3A8A]/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#0F172A]">
                                {proxyBlind ? c.blind_label : c.full_name}
                              </p>
                              <p className="font-mono text-[11px] text-[#64748B]">
                                {c.applicant_id} • {c.role_track}
                              </p>
                            </div>
                            {c.abstention_flag || c.evidence_score === null ? (
                              <Badge variant="amber">Abstained</Badge>
                            ) : (
                              <span
                                className={cn(
                                  "tabular-nums-data rounded-lg px-2 py-0.5 text-xs font-bold",
                                  c.band === "top_band"
                                    ? "bg-emerald-50 text-[#059669]"
                                    : "bg-red-50 text-[#DC2626]"
                                )}
                              >
                                {c.evidence_score}/100
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
                            {decisionBadge(c.recruiter_decision)}
                            <Button asChild size="sm" variant="indigo">
                              <Link href={`/recruiter/candidates/${c.applicant_id}`}>
                                Inspect
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="w-10 py-3 pr-2" aria-label="Select for comparison">
                      Cmp
                    </th>
                    <th className="py-3 pr-4">Candidate ID / Name</th>
                    <th className="py-3 pr-4">Evidence Score</th>
                    <th className="py-3 pr-4">Personal Action (&quot;I&quot; vs &quot;we&quot;)</th>
                    <th className="py-3 pr-4">Risk Signals</th>
                    <th className="py-3 pr-4">Decision &amp; Stage</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filtered.map((c) => (
                    <tr
                      key={c.applicant_id}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="py-4 pr-2 align-top">
                        <Checkbox
                          checked={compareIds.includes(c.applicant_id)}
                          onCheckedChange={() => toggleCompare(c.applicant_id)}
                          aria-label={`Compare ${proxyBlind ? c.blind_label : c.full_name}`}
                        />
                      </td>
                      <td className="py-4 pr-4">
                        <div className="font-semibold text-[#0F172A]">
                          {proxyBlind ? c.blind_label : c.full_name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748B]">
                          <span className="font-mono text-[11px]">{c.applicant_id}</span>
                          {" • "}
                          {proxyBlind
                            ? `${c.role_track} • College & Gap Masked`
                            : `${c.college} • ${c.role_track}`}
                        </div>
                        {!proxyBlind && c.resume_gap_note && (
                          <span className="mt-1 inline-block rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] text-[#475569]">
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
                              className={`tabular-nums-data text-base font-bold ${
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
                        <div className="tabular-nums-data text-xs font-semibold text-[#0F172A]">
                          &quot;I&quot;: {c.personal_action_signal.i_count} vs
                          &quot;we&quot;: {c.personal_action_signal.we_count}
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748B]">
                          {c.personal_action_signal.ownership_label}
                        </div>
                      </td>

                      <td className="py-4 pr-4">
                        <div className="flex flex-col gap-1">
                          <span className="tabular-nums-data text-xs font-medium text-[#0F172A]">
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
                        <div className="flex flex-col items-start gap-1">
                          {decisionBadge(c.recruiter_decision)}
                          <span className="text-[11px] text-[#64748B]">
                            {c.stage_status}
                          </span>
                        </div>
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

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                Side-by-Side Candidate Comparison
                <SimulatedBadge />
              </DialogTitle>
              <DialogDescription>
                Comparing {comparedCandidates.length} candidates across proof-of-work score, 8 engineering dimensions, and ownership signals.
              </DialogDescription>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 pr-4">Metric / Dimension</th>
                  {comparedCandidates.map((c) => (
                    <th key={c.applicant_id} className="py-2.5 pr-4 text-[#0F172A]">
                      <div>{proxyBlind ? c.blind_label : c.full_name}</div>
                      <div className="font-mono text-[10px] font-normal text-[#64748B]">
                        {c.applicant_id} • {c.role_track}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-[#334155]">
                    Evidence Score
                  </td>
                  {comparedCandidates.map((c) => (
                    <td key={c.applicant_id} className="tabular-nums-data py-2.5 pr-4 font-bold">
                      {c.abstention_flag || c.evidence_score === null
                        ? "Abstained"
                        : `${c.evidence_score}/100`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-[#334155]">
                    Personal Action (&quot;I&quot; / &quot;we&quot;)
                  </td>
                  {comparedCandidates.map((c) => (
                    <td key={c.applicant_id} className="tabular-nums-data py-2.5 pr-4">
                      {c.personal_action_signal.i_count} / {c.personal_action_signal.we_count}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-[#334155]">
                    Code Similarity
                  </td>
                  {comparedCandidates.map((c) => (
                    <td key={c.applicant_id} className="tabular-nums-data py-2.5 pr-4">
                      {c.risk_signals.code_similarity_pct}% ({c.risk_signals.speech_screen_consistency})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-[#334155]">
                    Recruiter Decision
                  </td>
                  {comparedCandidates.map((c) => (
                    <td key={c.applicant_id} className="py-2.5 pr-4">
                      {decisionBadge(c.recruiter_decision)}
                    </td>
                  ))}
                </tr>
                {(comparedCandidates[0]?.dimension_scores ?? []).map((dim, dIdx) => (
                  <tr key={dim.dimension}>
                    <td className="py-2 pr-4 text-[#475569]">{dim.dimension}</td>
                    {comparedCandidates.map((c) => {
                      const entry = c.dimension_scores?.[dIdx];
                      return (
                        <td
                          key={c.applicant_id}
                          className="tabular-nums-data py-2 pr-4 font-mono font-semibold text-[#0F172A]"
                        >
                          {entry?.score !== null && entry?.score !== undefined
                            ? `${entry.score.toFixed(1)} / 10`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
