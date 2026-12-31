"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bot,
  Briefcase,
  Cpu,
  Database,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { usePortal } from "@/components/shared/portal-provider";

interface OpsSnapshot {
  timestamp: string;
  candidates: {
    total: number;
    bands: { top_band: number; human_review: number; below_cutoff: number };
    abstained: number;
    pending_decision: number;
  };
  fairness: { cohorts_checked: number; violations_below_80: number; status: string };
  jobs: { total: number; direct_fit: number; adjacent: number };
  lms: { courses: number };
  supabase: {
    configured: boolean;
    sync: { lastSyncAt: string | null; lastError: string | null; failedCount: number };
  };
  gemini: {
    configured: boolean;
    modelChain: string[];
    lastUsedModel: string | null;
    lastSuccessAt: string | null;
    lastLatencyMs: number | null;
    lastError: string | null;
    totalCalls: number;
    successCount: number;
    failoverCount: number;
    fallbackCount: number;
  };
}

interface Recommendation {
  priority: "high" | "medium" | "low";
  area: string;
  title: string;
  action: string;
  href: string;
}

export default function AiOpsPage() {
  const { toast } = usePortal();
  const [snapshot, setSnapshot] = useState<OpsSnapshot | null>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [summary, setSummary] = useState<string>("");
  const [engine, setEngine] = useState<string>("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSnapshot = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/manage", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSnapshot(data.snapshot);
      setRecs(data.recommendations || []);
    } catch {
      toast({
        title: "Failed to load AI Ops snapshot",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const runAction = async (action: "audit" | "probe_gemini" | "sync_jobs") => {
    setBusyAction(action);
    try {
      const res = await fetch("/api/ai/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setSnapshot(data.snapshot);

      if (action === "audit") {
        setSummary(data.summary);
        setEngine(data.engine);
        setRecs(data.recommendations || []);
        toast({
          title: "AI System Audit complete",
          description: `Engine: ${data.engine}${data.latency_ms ? ` (${data.latency_ms}ms)` : ""}`,
          variant: "success",
        });
      } else if (action === "probe_gemini") {
        toast({
          title: data.probe?.ok ? "Gemini models healthy" : "Gemini probe failed",
          description: data.probe?.ok
            ? `${data.probe.model} responded in ${data.probe.latencyMs}ms`
            : "Check API key or quota in .env.local",
          variant: data.probe?.ok ? "success" : "error",
        });
      } else if (action === "sync_jobs") {
        toast({
          title: "Multi-source job sync complete",
          description: `Synced ${data.sync?.synced ?? 0} jobs (${data.sync?.duplicates_removed ?? 0} duplicates merged).`,
          variant: "success",
        });
      }
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Could not run action.",
        variant: "error",
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <Badge variant="indigo">
            <Bot className="mr-1 h-3 w-3" />
            AI Operations Control Plane
          </Badge>
          <h1 className="mt-2.5 text-2xl font-bold text-[#0F172A] sm:text-3xl">
            AI Platform Command Center
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
            Monitor Gemini health, audit live hiring &amp; fairness signals, and trigger
            AI-managed platform workflows — with human-in-the-loop oversight.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => runAction("probe_gemini")}
          >
            {busyAction === "probe_gemini" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-[#D90368]" />
            )}
            Ping Gemini
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => runAction("sync_jobs")}
          >
            {busyAction === "sync_jobs" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#1E3A8A]" />
            )}
            Sync Live Jobs
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => runAction("audit")}
          >
            {busyAction === "audit" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Run AI System Audit
          </Button>
        </div>
      </div>

      {loading || !snapshot ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-sm text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading live AI operations snapshot...
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TiltCard3D glowColor="magenta" maxTilt={4} liftPx={3}>
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                  <span>Gemini Chain</span>
                  <Cpu className="h-4 w-4 text-[#D90368]" />
                </div>
                <p className="mt-2 font-mono text-sm font-bold text-[#0F172A]">
                  {snapshot.gemini.lastUsedModel || snapshot.gemini.modelChain[0]}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {snapshot.gemini.lastLatencyMs
                    ? `${snapshot.gemini.lastLatencyMs}ms • ${snapshot.gemini.successCount}/${snapshot.gemini.totalCalls} ok`
                    : snapshot.gemini.configured
                    ? "Configured • Ready to probe"
                    : "Not configured"}
                </p>
              </Card>
            </TiltCard3D>

            <TiltCard3D glowColor="indigo" maxTilt={4} liftPx={3}>
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                  <span>Candidates</span>
                  <Activity className="h-4 w-4 text-[#1E3A8A]" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[#0F172A]">
                  {snapshot.candidates.total}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {snapshot.candidates.abstained} abstained • {snapshot.candidates.pending_decision} pending
                </p>
              </Card>
            </TiltCard3D>

            <TiltCard3D glowColor="emerald" maxTilt={4} liftPx={3}>
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                  <span>Fairness Monitor</span>
                  <ShieldCheck className="h-4 w-4 text-[#059669]" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[#0F172A]">
                  {snapshot.fairness.status}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {snapshot.fairness.violations_below_80} cohort(s) below 0.80
                </p>
              </Card>
            </TiltCard3D>

            <TiltCard3D glowColor="indigo" maxTilt={4} liftPx={3}>
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                  <span>Jobs &amp; Data</span>
                  <Database className="h-4 w-4 text-[#1E3A8A]" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[#0F172A]">
                  {snapshot.jobs.total}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {snapshot.lms.courses} LMS courses • {snapshot.supabase.sync.failedCount} sync errors
                </p>
              </Card>
            </TiltCard3D>
          </div>

          {/* Executive Summary */}
          {summary && (
            <Card className="border-indigo-200 bg-indigo-50/40">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base text-[#1E3A8A]">
                    AI Operations Summary
                  </CardTitle>
                  <Badge variant="indigo">{engine}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[#1E293B]">{summary}</p>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle>AI-Managed Action Queue</CardTitle>
              <CardDescription>
                Prioritized tasks detected from live platform state. All hiring decisions remain human-approved.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {recs.map((rec, idx) => (
                <div
                  key={`${rec.area}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          rec.priority === "high"
                            ? "rose"
                            : rec.priority === "medium"
                            ? "amber"
                            : "emerald"
                        }
                      >
                        {rec.priority}
                      </Badge>
                      <span className="text-xs font-semibold text-[#64748B]">
                        {rec.area}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A]">{rec.title}</p>
                    <p className="text-xs text-[#64748B]">{rec.action}</p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href={rec.href}>
                      <Briefcase className="h-3.5 w-3.5" />
                      Open
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
