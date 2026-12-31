"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QrCertificateModal } from "@/components/candidate/qr-certificate-modal";
import { usePortal } from "@/components/shared/portal-provider";
import {
  fetchCareerFlowMatches,
  syncLiveCareerFlowMatches,
} from "@/lib/api";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { INITIAL_CANDIDATES } from "@/lib/mock-data";
import type { CandidateRecord, CareerFlowJobMatch, VerifiedBadge } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CandidateDashboardPage() {
  const {
    progress,
    myCandidate,
    resetDemoProgress,
    toggleCandidateCounterfactual,
    toast,
  } = usePortal();
  // Fictional sample profiles bundled with the app, for previewing the hub
  // before (or alongside) your own results. Never other applicants' data.
  const [samples, setSamples] = useState<CandidateRecord[]>(() =>
    structuredClone(INITIAL_CANDIDATES)
  );
  const [selectedId, setSelectedId] = useState<string>(
    INITIAL_CANDIDATES[2]?.applicant_id ?? INITIAL_CANDIDATES[0].applicant_id
  );
  const [matches, setMatches] = useState<CareerFlowJobMatch[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [syncingJobs, setSyncingJobs] = useState(false);
  const [matchFilter, setMatchFilter] = useState<
    "all" | "Direct Fit" | "Adjacent Opportunity"
  >("all");
  const [modalBadge, setModalBadge] = useState<VerifiedBadge | null>(null);

  useEffect(() => {
    if (myCandidate) {
      setSelectedId(myCandidate.applicant_id);
    }
  }, [myCandidate?.applicant_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const profiles = useMemo(
    () => (myCandidate ? [myCandidate, ...samples] : samples),
    [myCandidate, samples]
  );

  const toggleChecklistItem = (applicantId: string, itemId: string) => {
    if (myCandidate && applicantId === myCandidate.applicant_id) {
      toggleCandidateCounterfactual(applicantId, itemId);
      return;
    }
    setSamples((prev) =>
      prev.map((c) =>
        c.applicant_id === applicantId
          ? {
              ...c,
              counterfactuals: c.counterfactuals.map((item) =>
                item.id === itemId ? { ...item, completed: !item.completed } : item
              ),
            }
          : c
      )
    );
  };

  useEffect(() => {
    let mounted = true;
    fetchCareerFlowMatches().then((data) => {
      if (mounted) {
        setMatches(data);
        setLoadingMatches(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeCandidate = useMemo(
    () => profiles.find((c) => c.applicant_id === selectedId) ?? profiles[0],
    [profiles, selectedId]
  );
  const viewingSample = !myCandidate || activeCandidate.applicant_id !== myCandidate.applicant_id;

  const filteredMatches = useMemo(() => {
    if (matchFilter === "all") return matches;
    return matches.filter((m) => m.match_type === matchFilter);
  }, [matches, matchFilter]);

  const completedCounterfactuals = activeCandidate.counterfactuals.filter(
    (c) => c.completed
  ).length;
  const totalCounterfactuals = activeCandidate.counterfactuals.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header + Perspective Switcher */}
      <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <Badge variant="default">Candidate Growth &amp; CareerFlow AI Hub</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
            Feedback, Verified Badges &amp; AI Job Matches
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Clear counterfactual coaching to level up your proof-of-work and
            explainable hybrid matches across live &amp; adjacent roles.
          </p>
        </div>

        {/* Demo profile selector */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-2">
          <span className="px-2 text-xs font-medium text-[#6B7280]">
            Profile:
          </span>
          {profiles.slice(0, 5).map((c) => (
            <button
              key={c.applicant_id}
              type="button"
              onClick={() => setSelectedId(c.applicant_id)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                c.applicant_id === activeCandidate.applicant_id
                  ? "bg-[#1E3A8A] text-white"
                  : "bg-gray-50 text-[#6B7280] hover:text-[#111827]"
              )}
            >
              {myCandidate && c.applicant_id === myCandidate.applicant_id
                ? "You"
                : `Sample: ${c.full_name.split(" ")[0]}`}{" "}
              (
              {c.abstention_flag
                ? "Abstained"
                : c.band === "top_band"
                ? "Top Band"
                : "Below Cutoff"}
              )
            </button>
          ))}
        </div>
      </div>

      {viewingSample && (
        <div
          role="note"
          className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <SimulatedBadge title="Fictional sample candidate bundled with the demo." />
          <span>
            You are viewing a fictional sample profile.{" "}
            {myCandidate
              ? "Select “You” to see your own results."
              : "Submit your proof-of-work (Step 3) to see your own results here."}
          </span>
        </div>
      )}

      {/* Candidate Band Banner */}
      <Card className="mb-8 p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#111827]">
                {activeCandidate.full_name}
              </h2>
              {!activeCandidate.abstention_flag && (
                <SimulatedBadge title="Scores come from a placeholder formula until AI grading ships in Phase 1." />
              )}
              {activeCandidate.abstention_flag ? (
                <Badge variant="amber">
                  <AlertTriangle className="h-3 w-3" />
                  Insufficient Evidence (Abstained)
                </Badge>
              ) : activeCandidate.band === "top_band" ? (
                <Badge variant="emerald">
                  <CheckCircle2 className="h-3 w-3" />
                  Top Band • Evidence Score {activeCandidate.evidence_score}/100
                </Badge>
              ) : (
                <Badge variant="rose">
                  Below Cutoff • Evidence Score {activeCandidate.evidence_score}/100
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#6B7280]">
              {activeCandidate.abstention_flag
                ? activeCandidate.abstention_reason
                : activeCandidate.star_brief.personal_action.summary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button asChild variant="outline">
              <Link href="/submit">
                Update Proof-of-Work
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            {myCandidate && !viewingSample && (
              <>
                <Button asChild variant="outline">
                  <a href="/api/progress?export=true" download>
                    <Download className="h-4 w-4 text-[#1E3A8A]" />
                    Export My Data (DPDP JSON)
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetDemoProgress();
                    toast({
                      title: "Application & data deleted",
                      description:
                        "Your DPDP Act 2023 deletion request removed your progress and submission record.",
                      variant: "info",
                    });
                  }}
                >
                  <Trash2 className="h-4 w-4 text-[#DC2626]" />
                  Withdraw &amp; Delete Data
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Top Grid: Counterfactual Feedback + Verified Skill Badges */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Counterfactual Feedback Panel */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#1E3A8A]">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>Actionable Counterfactual Feedback</CardTitle>
                  <CardDescription>
                    Exact missing proof needed to move up an evaluation band.
                  </CardDescription>
                </div>
              </div>
              {totalCounterfactuals > 0 && (
                <Badge variant="indigo">
                  {completedCounterfactuals}/{totalCounterfactuals} Planned
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Evidence Strengths */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#059669]">
                Verified Strengths
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-[#111827]">
                {activeCandidate.star_brief.situation_task.claims.map((cl) => (
                  <li key={cl.id} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    <span>
                      {cl.text}{" "}
                      <span className="font-mono text-[#6B7280]">
                        [{cl.timestamp_label}]
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {activeCandidate.counterfactuals.length === 0 ? (
              <div className="rounded-xl border border-[#E5E7EB] bg-gray-50 p-5 text-center text-sm text-[#6B7280]">
                All required rubric criteria are currently met for this candidate.
              </div>
            ) : (
              <div className="space-y-3">
                {activeCandidate.counterfactuals.map((item) => (
                  <label
                    key={item.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                      item.completed
                        ? "border-emerald-200 bg-emerald-50/40"
                        : "border-[#E5E7EB] bg-white hover:bg-gray-50/60"
                    )}
                  >
                    <Checkbox
                      checked={item.completed}
                      onCheckedChange={() => {
                        toggleChecklistItem(
                          activeCandidate.applicant_id,
                          item.id
                        );
                        toast({
                          title: item.completed
                            ? "Checklist item unchecked"
                            : "Action item marked ready",
                          description: item.expected_band_gain,
                          variant: "info",
                        });
                      }}
                      className="mt-0.5"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#111827]">
                          {item.criterion}
                        </span>
                        <Badge
                          variant={
                            item.current_status === "met"
                              ? "emerald"
                              : item.current_status === "partial"
                              ? "amber"
                              : "rose"
                          }
                        >
                          {item.current_status === "met"
                            ? "Verified"
                            : item.current_status === "partial"
                            ? "Partial Proof"
                            : "Missing Proof"}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-[#111827]">
                        {item.action_needed}
                      </p>
                      <p className="text-xs font-medium text-[#1E3A8A]">
                        Projected Impact: {item.expected_band_gain}
                      </p>
                      <Link
                        href="/lms"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                      >
                        Practice this skill in Acadex LMS
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Verified Skill Badges */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#059669]">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  Verified Skill Badges
                  <SimulatedBadge title="Badges are generated from the demo evaluation, not independently verified." />
                </CardTitle>
                <CardDescription>
                  Click any badge to preview its QR verifiable certificate.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeCandidate.verified_badges.map((bdg) => (
              <button
                key={bdg.id}
                type="button"
                onClick={() => setModalBadge(bdg)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition hover:border-[#1E3A8A]/40 hover:bg-[#DBEAFE]/20 cursor-pointer"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#111827]">
                      {bdg.skill}
                    </span>
                    <Badge variant="emerald">{bdg.level}</Badge>
                  </div>
                  <p className="text-xs text-[#6B7280]">
                    Issued {bdg.issued_at} • {bdg.credential_hash}
                  </p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-[#111827]">
                  <QrCode className="h-4 w-4" />
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* CareerFlow AI Live & Adjacent Job Matches */}
      <section className="mt-10">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A]">
              <Sparkles className="h-4 w-4" />
              CareerFlow AI Discovery Engine
            </div>
            <h2 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-bold text-[#111827]">
              Live &amp; Adjacent Job Matches
              <SimulatedBadge title="Job listings and match scores are sample data." />
            </h2>
            <p className="text-sm text-[#6B7280]">
              Explainable Hybrid Score = 0.50 Semantic + 0.30 Skill + 0.10
              Preference + 0.10 Freshness.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Tabs
              value={matchFilter}
              onValueChange={(v) =>
                setMatchFilter(
                  v as "all" | "Direct Fit" | "Adjacent Opportunity"
                )
              }
            >
              <TabsList>
                <TabsTrigger value="all">All Matches ({matches.length})</TabsTrigger>
                <TabsTrigger value="Direct Fit">Direct Fit</TabsTrigger>
                <TabsTrigger value="Adjacent Opportunity">
                  Adjacent Roles
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={syncingJobs}
              onClick={async () => {
                setSyncingJobs(true);
                try {
                  const skills = Array.from(
                    new Set([
                      ...(progress.applicant_profile.extracted_skills ?? []),
                      ...activeCandidate.verified_badges.map((b) => b.skill),
                    ])
                  );
                  const res = await syncLiveCareerFlowMatches(skills);
                  setMatches(res.matches);
                  toast({
                    title: `Synced ${res.synced} live roles`,
                    description: `Remotive: ${res.sources.remotive ?? 0} • Arbeitnow: ${res.sources.arbeitnow ?? 0} (deduplicated & scored).`,
                    variant: "success",
                  });
                } catch (err) {
                  toast({
                    title: "Live job sync failed",
                    description:
                      err instanceof Error ? err.message : "Could not reach public job feeds.",
                    variant: "error",
                  });
                } finally {
                  setSyncingJobs(false);
                }
              }}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", syncingJobs && "animate-spin")} />
              {syncingJobs ? "Syncing..." : "Sync Live Jobs"}
            </Button>
          </div>
        </div>

        {loadingMatches ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {filteredMatches.map((job) => (
              <Card key={job.id} className="flex flex-col justify-between p-6">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            job.match_type === "Adjacent Opportunity"
                              ? "indigo"
                              : "default"
                          }
                        >
                          {job.match_type}
                        </Badge>
                        <Badge
                          variant={
                            job.verification_status === "Verified Official"
                              ? "emerald"
                              : "neutral"
                          }
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {job.verification_status}
                        </Badge>
                      </div>
                      <h3 className="mt-2.5 text-lg font-bold text-[#111827]">
                        {job.title}
                      </h3>
                      <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                        <Briefcase className="h-3.5 w-3.5" />
                        {job.company} • {job.location} • {job.salary_range}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#DBEAFE] px-3.5 py-2 text-center">
                      <p className="text-[10px] font-semibold uppercase text-[#1E3A8A]">
                        Hybrid
                      </p>
                      <p className="text-xl font-bold text-[#1E3A8A]">
                        {job.hybrid_score.total}%
                      </p>
                    </div>
                  </div>

                  {/* Hybrid Score Mini-Bars */}
                  <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5">
                    <p className="mb-2.5 text-[11px] font-semibold text-[#111827]">
                      Explainable Breakdown (0.50 Semantic + 0.30 Skill + 0.10
                      Preference + 0.10 Freshness)
                    </p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                      {[
                        {
                          label: "Semantic (50%)",
                          val: job.hybrid_score.semantic,
                          color: "bg-[#1E3A8A]",
                        },
                        {
                          label: "Skill (30%)",
                          val: job.hybrid_score.skill,
                          color: "bg-[#1E3A8A]",
                        },
                        {
                          label: "Pref (10%)",
                          val: job.hybrid_score.preference,
                          color: "bg-[#059669]",
                        },
                        {
                          label: "Fresh (10%)",
                          val: job.hybrid_score.freshness,
                          color: "bg-[#D97706]",
                        },
                      ].map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between text-[10px] text-[#6B7280]">
                            <span>{bar.label}</span>
                            <span className="font-semibold text-[#111827]">
                              {bar.val}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                            <div
                              className={cn("h-full rounded-full", bar.color)}
                              style={{ width: `${bar.val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Matched vs Missing Skills */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#059669]">
                        Matched:
                      </span>
                      {job.matched_skills.map((sk) => (
                        <Badge key={sk} variant="emerald">
                          {sk}
                        </Badge>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#D97706]">
                        Missing / Upskill:
                      </span>
                      {job.missing_skills.map((sk) => (
                        <Badge key={sk} variant="amber">
                          {sk}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-4 text-xs">
                  <span className="inline-flex items-center gap-1 text-[#6B7280]">
                    <Clock className="h-3.5 w-3.5" />
                    Last Verified: {job.last_verified}
                  </span>
                  <Button asChild size="sm" variant="outline">
                    <a href={job.source_url} target="_blank" rel="noreferrer">
                      Source Posting
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <QrCertificateModal
        badge={modalBadge}
        candidateName={activeCandidate.full_name}
        open={Boolean(modalBadge)}
        onOpenChange={(open) => {
          if (!open) setModalBadge(null);
        }}
      />
    </div>
  );
}
