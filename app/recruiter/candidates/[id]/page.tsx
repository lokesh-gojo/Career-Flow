"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ExternalLink,
  EyeOff,
  FileCode2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SimulatedBadge, DemoDataNotice } from "@/components/shared/simulated-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CitedVideoPlayer } from "@/components/recruiter/cited-video-player";
import { usePortal } from "@/components/shared/portal-provider";
import {
  fetchCandidateById,
  fetchLatestGradingRunApi,
  runAiGraderApi,
  submitRecruiterDecision,
} from "@/lib/api";
import type {
  CandidateRecord,
  GradingRunResult,
  RecruiterDecision,
  TimestampClaim,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CandidateReviewDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    candidates,
    hydrated,
    proxyBlind,
    setProxyBlind,
    updateCandidateDecision,
    upsertLocalCandidate,
    toast,
  } = usePortal();

  const contextCandidate = useMemo(
    () => candidates.find((c) => c.applicant_id === params?.id) ?? null,
    [candidates, params?.id]
  );
  const [fetchedCandidate, setFetchedCandidate] =
    useState<CandidateRecord | null>(null);
  const [lookupDone, setLookupDone] = useState(false);

  useEffect(() => {
    let active = true;
    if (!params?.id || contextCandidate) {
      setLookupDone(true);
      return;
    }
    setLookupDone(false);
    fetchCandidateById(params.id, proxyBlind)
      .then((record) => {
        if (!active) return;
        setFetchedCandidate(record);
        if (record) upsertLocalCandidate(record);
        setLookupDone(true);
      })
      .catch(() => {
        if (active) setLookupDone(true);
      });
    return () => {
      active = false;
    };
  }, [params?.id, contextCandidate, upsertLocalCandidate, proxyBlind]);

  const candidate = contextCandidate ?? fetchedCandidate;

  const { currentIndex, prevCandidate, nextCandidate } = useMemo(() => {
    if (!candidate || candidates.length === 0) {
      return { currentIndex: -1, prevCandidate: null, nextCandidate: null };
    }
    const idx = candidates.findIndex(
      (c) => c.applicant_id === candidate.applicant_id
    );
    return {
      currentIndex: idx,
      prevCandidate: idx > 0 ? candidates[idx - 1] : null,
      nextCandidate:
        idx >= 0 && idx < candidates.length - 1 ? candidates[idx + 1] : null,
    };
  }, [candidates, candidate]);

  const [activeClaimId, setActiveClaimId] = useState<string | null>(null);
  const [seekSec, setSeekSec] = useState<number | null>(null);
  const [seekTrigger, setSeekTrigger] = useState(0);
  const [overrideNote, setOverrideNote] = useState(
    candidate?.override_note || ""
  );
  const [gradingRun, setGradingRun] = useState<GradingRunResult | null>(null);
  const [runningGrader, setRunningGrader] = useState(false);

  useEffect(() => {
    if (!candidate?.applicant_id) return;
    let active = true;
    fetchLatestGradingRunApi(candidate.applicant_id)
      .then((run) => {
        if (active) setGradingRun(run);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [candidate?.applicant_id]);

  const handleRunAiGrader = async () => {
    if (!candidate) return;
    setRunningGrader(true);
    try {
      const res = await runAiGraderApi({
        applicant_id: candidate.applicant_id,
        github_url: candidate.github_url,
        live_demo_url: candidate.live_demo_url,
        role_track: candidate.role_track,
        video_duration_sec: candidate.video_duration_sec,
      });
      setGradingRun(res.grading_run);
      const refreshed = await fetchCandidateById(candidate.applicant_id, proxyBlind);
      if (refreshed) upsertLocalCandidate(refreshed);
      toast({
        title: "AI Task & Repo Grader completed",
        description: `Engine: ${res.grading_run.grading_engine} • Files inspected: ${res.grading_run.repo_signals.file_count} • Tests: ${res.grading_run.repo_signals.test_file_count}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "AI Grader error",
        description:
          err instanceof Error ? err.message : "Could not grade repository.",
        variant: "error",
      });
    } finally {
      setRunningGrader(false);
    }
  };
  const [overrideError, setOverrideError] = useState("");
  const [savingDecision, setSavingDecision] = useState(false);

  useEffect(() => {
    setOverrideNote(candidate?.override_note || "");
    setOverrideError("");
  }, [candidate?.applicant_id, candidate?.override_note]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft" && prevCandidate) {
        router.push(`/recruiter/candidates/${prevCandidate.applicant_id}`);
      } else if (e.key === "ArrowRight" && nextCandidate) {
        router.push(`/recruiter/candidates/${nextCandidate.applicant_id}`);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prevCandidate, nextCandidate, router]);

  if (!candidate && (!hydrated || !lookupDone)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#6B7280]">
        Loading candidate submission...
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-[#111827]">
          Candidate submission not found
        </h1>
        <Button asChild className="mt-4">
          <Link href="/recruiter/dashboard">Back to Dashboard</Link>
        </Button>
      </div>
    );
  }

  const allClaims: TimestampClaim[] = [
    ...candidate.star_brief.situation_task.claims,
    ...candidate.star_brief.personal_action.claims,
    ...candidate.star_brief.measurable_result.claims,
  ];

  const starChartData = [
    {
      block: "Situation/Task",
      weight: candidate.star_brief.situation_task.weight,
      claims: candidate.star_brief.situation_task.claims.length,
    },
    {
      block: "Personal Action",
      weight: candidate.star_brief.personal_action.weight,
      claims: candidate.star_brief.personal_action.claims.length,
    },
    {
      block: "Result",
      weight: candidate.star_brief.measurable_result.weight,
      claims: candidate.star_brief.measurable_result.claims.length,
    },
  ];

  const handleSeek = (claim: TimestampClaim) => {
    setActiveClaimId(claim.id);
    setSeekSec(claim.timestamp_seconds);
    setSeekTrigger((t) => t + 1);
  };

  const isOverrideDecision = (decision: RecruiterDecision) => {
    if (decision === "more_evidence") {
      return candidate.band === "top_band";
    }
    if (decision === "shortlisted" && candidate.band !== "top_band") {
      return true;
    }
    if (decision === "rejected" && candidate.band === "top_band") {
      return true;
    }
    return false;
  };

  const handleDecision = async (decision: RecruiterDecision) => {
    if (isOverrideDecision(decision) && overrideNote.trim().length < 10) {
      setOverrideError(
        "A brief justification note (10+ characters) is required when overriding the AI evaluation band."
      );
      toast({
        title: "Override note required",
        description:
          "Document your rationale when overriding the AI evidence band.",
        variant: "warning",
      });
      return;
    }
    setOverrideError("");
    setSavingDecision(true);
    try {
      const res = await submitRecruiterDecision({
        applicant_id: candidate.applicant_id,
        decision,
        override_note: overrideNote.trim() || undefined,
        blind: proxyBlind,
      });
      updateCandidateDecision(
        candidate.applicant_id,
        decision,
        overrideNote.trim() || undefined
      );
      if (res.candidate) {
        upsertLocalCandidate(res.candidate);
      }
      toast({
        title: `Decision recorded: ${
          decision === "shortlisted"
            ? "Shortlisted"
            : decision === "more_evidence"
            ? "Requested More Evidence"
            : "Rejected"
        }`,
        description: `${
          proxyBlind ? candidate.blind_label : candidate.full_name
        } saved to database.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Failed to save decision",
        description:
          err instanceof Error ? err.message : "Could not update candidate.",
        variant: "error",
      });
    } finally {
      setSavingDecision(false);
    }
  };

  const renderClaimButton = (claim: TimestampClaim) => {
    const active = activeClaimId === claim.id;
    return (
      <li
        key={claim.id}
        className={cn(
          "flex items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
          active
            ? "border-[#D90368] bg-[#FCE7F3]/50"
            : "border-[#E5E7EB] bg-white hover:bg-gray-50"
        )}
      >
        <button
          type="button"
          onClick={() => handleSeek(claim)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D90368] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white hover:bg-[#b80257] cursor-pointer"
        >
          <Play className="h-2.5 w-2.5 fill-current" />
          [{claim.timestamp_label}]
        </button>
        <div className="flex-1">
          <p className="leading-relaxed text-[#111827]">{claim.text}</p>
          <span className="mt-1 inline-block text-[10px] uppercase tracking-wide text-[#6B7280]">
            Source: {claim.evidence_source}
          </span>
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/recruiter/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Shortlist Dashboard
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-[#111827]">
              {proxyBlind ? candidate.blind_label : candidate.full_name}
            </h1>
            {candidate.abstention_flag || candidate.evidence_score === null ? (
              <Badge variant="amber">
                <AlertTriangle className="h-3 w-3" />
                Insufficient Evidence (Abstained)
              </Badge>
            ) : (
              <Badge
                variant={candidate.band === "top_band" ? "emerald" : "rose"}
              >
                Evidence Score: {candidate.evidence_score}/100
              </Badge>
            )}
            <Badge variant="indigo">{candidate.stage_status}</Badge>
          </div>
          <p className="mt-1 text-xs text-[#6B7280]">
            {candidate.applicant_id} • {candidate.role_track} •{" "}
            {proxyBlind
              ? "Institution & Timeline Gaps Masked"
              : candidate.college}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentIndex >= 0 && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2 py-1 shadow-2xs">
              <Button
                asChild={Boolean(prevCandidate)}
                type="button"
                size="sm"
                variant="ghost"
                disabled={!prevCandidate}
                className="h-7 px-2 text-xs"
              >
                {prevCandidate ? (
                  <Link
                    href={`/recruiter/candidates/${prevCandidate.applicant_id}`}
                    aria-label="Previous candidate"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Link>
                ) : (
                  <span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </span>
                )}
              </Button>
              <span className="tabular-nums-data px-1.5 font-mono text-[11px] font-semibold text-[#64748B]">
                {currentIndex + 1}/{candidates.length}
              </span>
              <Button
                asChild={Boolean(nextCandidate)}
                type="button"
                size="sm"
                variant="ghost"
                disabled={!nextCandidate}
                className="h-7 px-2 text-xs"
              >
                {nextCandidate ? (
                  <Link
                    href={`/recruiter/candidates/${nextCandidate.applicant_id}`}
                    aria-label="Next candidate"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span>
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </Button>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
            <EyeOff className="h-4 w-4 text-[#1E3A8A]" />
            <span className="text-xs font-medium text-[#0F172A]">
              Proxy-Blind
            </span>
            <Switch checked={proxyBlind} onCheckedChange={setProxyBlind} />
          </div>
          <Button asChild variant="outline" size="sm">
            <a href={candidate.github_url} target="_blank" rel="noreferrer">
              <FileCode2 className="h-3.5 w-3.5" />
              GitHub Repo
              <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
          {candidate.commit_sha && (
            <Badge variant="emerald" className="font-mono text-[11px]">
              SHA: {candidate.commit_sha.slice(0, 7)}
            </Badge>
          )}
          {candidate.github_verified === false && (
            <Badge variant="rose" className="text-[11px]">
              GitHub 404 (Unreachable)
            </Badge>
          )}
        </div>
      </div>

      {/* Abstention Notice if applicable */}
      {candidate.abstention_flag && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
          <div>
            <p className="font-semibold">
              Explicit AI Abstention — Insufficient Evidence
            </p>
            <p className="mt-0.5 leading-relaxed">
              {candidate.abstention_reason}
            </p>
          </div>
        </div>
      )}

      <DemoDataNotice>
        The walkthrough video, timestamps, STAR claims, evidence score and integrity
        signals on this page are generated for the demo — they were not measured
        from this candidate&apos;s submission. Do not base hiring decisions on them.
      </DemoDataNotice>

      {/* Split-Screen Video Player + 60-Second Cited STAR Brief */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <Card className="p-4">
            <CitedVideoPlayer
              durationSec={candidate.video_duration_sec}
              activeTimestampSec={seekSec}
              seekTrigger={seekTrigger}
              claims={allClaims}
            />
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold text-[#111827]">
              Weighted STAR Evidence Allocation
            </p>
            <div className="mt-2 h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={starChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <XAxis type="number" domain={[0, 70]} hide />
                  <YAxis
                    type="category"
                    dataKey="block"
                    width={100}
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                  />
                  <Tooltip
                    formatter={(val) => [`${val}% Weight`, "STAR Weight"]}
                  />
                  <Bar
                    dataKey="weight"
                    fill="#D90368"
                    radius={[0, 6, 6, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Right: 60-Second Cited Recruiter Brief */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  60-Second Cited Recruiter Brief
                  <SimulatedBadge />
                </CardTitle>
                <CardDescription>
                  Click any magenta timestamp pill to jump directly to that
                  walkthrough moment.
                </CardDescription>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <Badge variant="default" className="tabular-nums-data">
                  &quot;I&quot; {candidate.star_brief.personal_action.i_ratio}% /
                  &quot;we&quot; {candidate.star_brief.personal_action.we_ratio}%
                </Badge>
                <div
                  className="flex h-1.5 w-32 overflow-hidden rounded-full bg-gray-200"
                  title="Individual ownership ratio"
                >
                  <div
                    className="h-full bg-[#D90368]"
                    style={{
                      width: `${candidate.star_brief.personal_action.i_ratio}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Situation / Task */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">
                  1. Situation / Task
                </h3>
                <Badge variant="neutral">
                  {candidate.star_brief.situation_task.weight}% Weight
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-[#6B7280]">
                {candidate.star_brief.situation_task.summary}
              </p>
              <ul className="space-y-2">
                {candidate.star_brief.situation_task.claims.map(
                  renderClaimButton
                )}
              </ul>
            </div>

            {/* Personal Action */}
            <div className="space-y-2.5 border-t border-[#E5E7EB] pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">
                  2. Personal Action (&quot;I&quot; Ownership Signal)
                </h3>
                <Badge variant="default">
                  {candidate.star_brief.personal_action.weight}% Weight
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-[#6B7280]">
                {candidate.star_brief.personal_action.summary}
              </p>
              <ul className="space-y-2">
                {candidate.star_brief.personal_action.claims.map(
                  renderClaimButton
                )}
              </ul>
            </div>

            {/* Measurable Result */}
            <div className="space-y-2.5 border-t border-[#E5E7EB] pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">
                  3. Measurable Result
                </h3>
                <Badge variant="emerald">
                  {candidate.star_brief.measurable_result.weight}% Weight
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-[#6B7280]">
                {candidate.star_brief.measurable_result.summary}
              </p>
              <ul className="space-y-2">
                {candidate.star_brief.measurable_result.claims.map(
                  renderClaimButton
                )}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Panels: Step 4 Probing Q&A + Trust & Integrity Risk Panel */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Step 4 Adaptive Probing Q&amp;A</CardTitle>
            <CardDescription>
              Follow-up answers verifying individual ownership of Step 3 gaps.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" defaultValue={["qa-0"]}>
              {candidate.probing_qa.map((qa, idx) => (
                <AccordionItem key={qa.id} value={`qa-${idx}`}>
                  <AccordionTrigger>
                    <div className="flex flex-wrap items-center gap-2 pr-2">
                      <span className="rounded bg-[#FCE7F3] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#D90368]">
                        [{qa.timestamp_ref}]
                      </span>
                      <span>{qa.question}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2">
                    <p className="text-xs leading-relaxed text-[#111827]">
                      {qa.answer_summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">
                        Mode: {qa.answer_mode} ({qa.duration_sec}s)
                      </Badge>
                      <Badge
                        variant={qa.verified_ownership ? "emerald" : "amber"}
                      >
                        {qa.verified_ownership
                          ? "Ownership Verified"
                          : "Needs Clarification"}
                      </Badge>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>

        {/* Trust & Integrity Risk Panel */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Trust &amp; Integrity Risk Panel
              <SimulatedBadge title="Code similarity and speech-vs-screen results are placeholders; no plagiarism or authenticity check ran." />
            </CardTitle>
            <CardDescription>
              AST similarity (`pgvector`) and speech-vs-screen alignment.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-[#92400E]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
              <span>
                Risk signals are for human review only — never automatic
                rejections.
              </span>
            </div>

            <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#6B7280]">
                  Code Similarity (pgvector)
                </span>
                <span
                  className={`font-bold ${
                    candidate.risk_signals.code_similarity_pct > 25
                      ? "text-[#DC2626]"
                      : "text-[#059669]"
                  }`}
                >
                  {candidate.risk_signals.code_similarity_pct}%
                </span>
              </div>
              {candidate.risk_signals.pgvector_nearest_repo && (
                <p className="text-[11px] text-[#6B7280]">
                  Nearest Match: {candidate.risk_signals.pgvector_nearest_repo}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3">
                <span className="font-medium text-[#6B7280]">
                  Speech-vs-Screen Consistency
                </span>
                <Badge
                  variant={
                    candidate.risk_signals.speech_screen_consistency ===
                    "Consistent"
                      ? "emerald"
                      : candidate.risk_signals.speech_screen_consistency ===
                        "Minor Gap"
                      ? "amber"
                      : "rose"
                  }
                >
                  {candidate.risk_signals.speech_screen_consistency}
                </Badge>
              </div>
              <p className="leading-relaxed text-[#111827]">
                {candidate.risk_signals.authenticity_notes}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 8-Dimension Engineering Scorecard (ArcEval Benchmark) */}
      {candidate.dimension_scores && candidate.dimension_scores.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  8-Dimension Engineering Scorecard (0–10)
                  <SimulatedBadge title="Derived from placeholder evidence score until live sandbox/LLM grading runs." />
                </CardTitle>
                <CardDescription>
                  Benchmark dimensions across decomposition, first principles, debugging, and communication clarity.
                </CardDescription>
              </div>
              <Badge variant="indigo">ArcEval Benchmark View</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {candidate.dimension_scores.map((dim) => (
                <div
                  key={dim.dimension}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {dim.dimension}
                    </span>
                    <span className="tabular-nums-data font-mono text-xs font-bold text-[#1E3A8A]">
                      {dim.score !== null ? `${dim.score.toFixed(1)}/10` : "Abstained"}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        dim.score === null
                          ? "bg-amber-400"
                          : dim.score >= 7.5
                          ? "bg-[#059669]"
                          : dim.score >= 6
                          ? "bg-[#1E3A8A]"
                          : "bg-[#D97706]"
                      )}
                      style={{
                        width: `${dim.score !== null ? Math.min(100, dim.score * 10) : 20}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] leading-snug text-[#64748B]">
                    {dim.note}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* AI Task & Repo Grader + Walkthrough Monitor Card */}
      <Card className="mt-6 border-indigo-200/80">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#1E3A8A]">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>AI Task &amp; Repo Grader + Video Monitor</CardTitle>
                <CardDescription>
                  Automated rubric scoring with file citations, prompt-injection scanning, and non-biometric walkthrough signals.
                </CardDescription>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={runningGrader}
              onClick={handleRunAiGrader}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", runningGrader && "animate-spin")} />
              {runningGrader ? "Grading Repo & Video..." : gradingRun ? "Re-Run AI Grader" : "Run AI Repo Grader"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {gradingRun ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="indigo">{gradingRun.grading_engine}</Badge>
                <Badge variant={gradingRun.repo_signals.exists === false ? "rose" : "emerald"}>
                  Repo Files: {gradingRun.repo_signals.file_count} ({gradingRun.repo_signals.test_file_count} tests)
                </Badge>
                <Badge variant={gradingRun.video_monitor.privacy_shield_status === "Clean" ? "emerald" : "rose"}>
                  Privacy Shield: {gradingRun.video_monitor.privacy_shield_status}
                </Badge>
                {gradingRun.prompt_injection_detected && (
                  <Badge variant="rose">Prompt Injection Flagged</Badge>
                )}
                {gradingRun.commit_sha && (
                  <span className="font-mono text-[11px] text-[#64748B]">
                    commit {gradingRun.commit_sha.slice(0, 7)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {gradingRun.rubric_breakdown.map((item) => (
                  <div
                    key={item.criterion_id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {item.criterion_name} ({item.weight}%)
                      </span>
                      <span className="font-mono text-xs font-bold text-[#1E3A8A]">
                        {item.score_0_to_5 !== null ? `${item.score_0_to_5}/5` : "Abstained"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#475569]">{item.rationale}</p>
                    {item.evidence_citations.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.evidence_citations.map((cit) => (
                          <span
                            key={cit}
                            className="rounded bg-white px-2 py-0.5 font-mono text-[10px] text-[#334155] border border-[#E2E8F0]"
                          >
                            {cit}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#E2E8F0] p-4 text-xs text-[#64748B]">
              Click &ldquo;Run AI Repo Grader&rdquo; to inspect this repository&apos;s live commit tree, tests, SQL/API evidence, prompt-injection safety, and walkthrough monitor telemetry.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Recruiter Decision & Override Bar */}
      <Card className="mt-6 border-[#1E3A8A]/25 bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
                <ShieldCheck className="h-4 w-4" />
                Recruiter Decision &amp; Human Oversight Override
              </div>
              <span className="font-mono text-[11px] text-[#64748B]">
                Current: {candidate.recruiter_decision}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Verified personal code ownership in Step 4 audio.",
                "Need live SQL EXPLAIN ANALYZE clip before shortlist.",
                "High similarity / speech-screen mismatch confirmed.",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setOverrideNote(preset)}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] transition hover:border-[#1E3A8A]/40 hover:text-[#1E3A8A] cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <Textarea
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              placeholder="Document review notes (mandatory 10+ chars if overriding the AI evidence band)..."
              className="min-h-[76px]"
            />
            {overrideError && (
              <p className="text-xs font-medium text-[#DC2626]">
                {overrideError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="emerald"
              disabled={savingDecision}
              onClick={() => handleDecision("shortlisted")}
            >
              <CheckCircle2 className="h-4 w-4" />
              Shortlist
            </Button>
            <Button
              type="button"
              variant="amber"
              disabled={savingDecision}
              onClick={() => handleDecision("more_evidence")}
            >
              Request More Evidence
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={savingDecision}
              onClick={() => handleDecision("rejected")}
            >
              Reject
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
