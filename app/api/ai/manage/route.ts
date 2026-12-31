import { requireRecruiter } from "@/lib/server/auth";
import {
  generateGeminiJson,
  getGeminiDiagnostics,
  probeGeminiHealth,
} from "@/lib/server/gemini";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { syncLiveJobsFromPublicApis } from "@/lib/server/live-jobs";
import { listLmsCoursesForSession } from "@/lib/server/lms-repositories";
import {
  listAuditLogs,
  listCandidates,
  listFairnessSnapshot,
  listJobMatches,
  recordAuditLog,
} from "@/lib/server/repositories";
import {
  getSupabaseSyncDiagnostics,
  isSupabaseConfigured,
  syncAuditLogToSupabase,
} from "@/lib/server/supabase";

export const runtime = "nodejs";

export interface AiOpsRecommendation {
  priority: "high" | "medium" | "low";
  area: "Pipeline" | "Fairness" | "Job Discovery" | "AI Model" | "Compliance";
  title: string;
  action: string;
  href: string;
}

function buildSnapshot() {
  const candidates = listCandidates();
  const matches = listJobMatches();
  const courses = listLmsCoursesForSession("ops-snapshot");
  const fairness = listFairnessSnapshot(false);
  const audits = listAuditLogs(10);

  const bands = {
    top_band: candidates.filter((c) => c.band === "top_band").length,
    human_review: candidates.filter((c) => c.band === "human_review").length,
    below_cutoff: candidates.filter((c) => c.band === "below_cutoff").length,
  };
  const abstained = candidates.filter((c) => c.abstention_flag).length;
  const pendingDecision = candidates.filter((c) => c.recruiter_decision === "pending").length;
  const fairnessViolations = fairness.cohorts.filter((c) => c.impact_ratio < 0.8).length;

  return {
    timestamp: new Date().toISOString(),
    candidates: {
      total: candidates.length,
      bands,
      abstained,
      pending_decision: pendingDecision,
    },
    fairness: {
      cohorts_checked: fairness.cohorts.length,
      violations_below_80: fairnessViolations,
      status: fairnessViolations > 0 ? "Alert" : "Compliant",
    },
    jobs: {
      total: matches.length,
      direct_fit: matches.filter((m) => m.match_type === "Direct Fit").length,
      adjacent: matches.filter((m) => m.match_type === "Adjacent Opportunity").length,
    },
    lms: {
      courses: courses.length,
    },
    supabase: {
      configured: isSupabaseConfigured(),
      sync: getSupabaseSyncDiagnostics(),
    },
    gemini: getGeminiDiagnostics(),
    recent_audit_count: audits.length,
  };
}

function deterministicRecommendations(
  snap: ReturnType<typeof buildSnapshot>
): AiOpsRecommendation[] {
  const recs: AiOpsRecommendation[] = [];
  if (snap.candidates.abstained > 0) {
    recs.push({
      priority: "high",
      area: "Pipeline",
      title: `${snap.candidates.abstained} abstained candidate(s) awaiting human review`,
      action: "Review evidence gaps in the Human Review band before making final hiring decisions.",
      href: "/recruiter/dashboard",
    });
  }
  if (snap.fairness.violations_below_80 > 0) {
    recs.push({
      priority: "high",
      area: "Fairness",
      title: `${snap.fairness.violations_below_80} cohort(s) below four-fifths (0.80) ratio`,
      action: "Inspect active proxy variables and tighten rubric wording to remove disparate impact.",
      href: "/recruiter/fairness",
    });
  }
  if (snap.candidates.pending_decision > 0) {
    recs.push({
      priority: "medium",
      area: "Compliance",
      title: `${snap.candidates.pending_decision} pending recruiter decision(s)`,
      action: "Record named reviewer decisions or written override justifications for the audit trail.",
      href: "/recruiter/dashboard",
    });
  }
  if (!snap.gemini.lastSuccessAt) {
    recs.push({
      priority: "medium",
      area: "AI Model",
      title: "Gemini model chain has not been probed this session",
      action: "Run Ping Gemini Models to verify live latency and failover readiness.",
      href: "/recruiter/ai-ops",
    });
  }
  if (snap.jobs.total < 25) {
    recs.push({
      priority: "low",
      area: "Job Discovery",
      title: "Refresh live multi-source job inventory",
      action: "Trigger Sync Live Jobs to pull fresh Remotive, Jobicy, and Arbeitnow listings.",
      href: "/recruiter/ai-ops",
    });
  }
  if (recs.length === 0) {
    recs.push({
      priority: "low",
      area: "Pipeline",
      title: "All platform signals are healthy",
      action: "Continue monitoring fairness ratios and candidate walkthrough quality.",
      href: "/recruiter/dashboard",
    });
  }
  return recs;
}

export async function GET(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const snapshot = buildSnapshot();
    return jsonOk({
      snapshot,
      recommendations: deterministicRecommendations(snapshot),
    });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const reviewer = requireRecruiter(request);
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    const action = body.action || "audit";

    if (action === "probe_gemini") {
      const probe = await probeGeminiHealth();
      const entry = recordAuditLog({
        actor_role: "recruiter",
        action: "AI_OPS_GEMINI_PROBE",
        target_id: probe.model || "gemini-chain",
        previous_value: null,
        new_value: probe.ok ? `OK (${probe.latencyMs}ms)` : "FAILED",
        rationale: `Triggered by ${reviewer} from AI Operations Control Plane.`,
      });
      await syncAuditLogToSupabase(entry);
      return jsonOk({
        action,
        probe,
        snapshot: buildSnapshot(),
      });
    }

    if (action === "sync_jobs") {
      const sync = await syncLiveJobsFromPublicApis();
      const entry = recordAuditLog({
        actor_role: "recruiter",
        action: "AI_OPS_JOB_SYNC",
        target_id: "job_matches",
        previous_value: null,
        new_value: `synced=${sync.synced}, dupes=${sync.duplicates_removed}`,
        rationale: `Multi-source job sync triggered by ${reviewer} from AI Operations Control Plane.`,
      });
      await syncAuditLogToSupabase(entry);
      return jsonOk({
        action,
        sync: {
          synced: sync.synced,
          duplicates_removed: sync.duplicates_removed,
          provider_status: sync.provider_status,
        },
        snapshot: buildSnapshot(),
      });
    }

    if (action === "audit") {
      const snapshot = buildSnapshot();
      const fallback = deterministicRecommendations(snapshot);

      const ai = await generateGeminiJson<{
        summary?: string;
        recommendations?: AiOpsRecommendation[];
      }>(
        [
          "You are the CareerFlow AI Operations Copilot. Analyze this live platform snapshot and return a concise executive status summary plus 3-5 prioritized actions.",
          "HONESTY RULE: Base every statement strictly on the numbers provided. Never invent metrics.",
          "SAFETY RULE: Keep final hiring decisions strictly human-in-the-loop (no automated rejections).",
          `Live snapshot:\n${JSON.stringify(snapshot)}`,
          'Return JSON: { "summary": string, "recommendations": [{ "priority": "high"|"medium"|"low", "area": "Pipeline"|"Fairness"|"Job Discovery"|"AI Model"|"Compliance", "title": string, "action": string, "href": "/recruiter/dashboard"|"/recruiter/fairness"|"/recruiter/rubric-builder"|"/recruiter/ai-ops"|"/lms" }] }',
        ].join("\n\n"),
        { temperature: 0.15, timeoutMs: 12000 }
      );

      const allowedHrefs = new Set([
        "/recruiter/dashboard",
        "/recruiter/fairness",
        "/recruiter/rubric-builder",
        "/recruiter/ai-ops",
        "/lms",
      ]);

      const recommendations =
        ai?.data?.recommendations && ai.data.recommendations.length > 0
          ? ai.data.recommendations.slice(0, 5).map((r) => ({
              priority:
                r.priority === "high" || r.priority === "low" ? r.priority : "medium",
              area:
                r.area === "Fairness" ||
                r.area === "Job Discovery" ||
                r.area === "AI Model" ||
                r.area === "Compliance"
                  ? r.area
                  : "Pipeline",
              title: String(r.title || "Review platform health").trim(),
              action: String(r.action || "").trim(),
              href: allowedHrefs.has(r.href) ? r.href : "/recruiter/dashboard",
            }))
          : fallback;

      const engine = ai ? ai.model : "deterministic-ops-v1";
      const summary =
        ai?.data?.summary?.trim() ||
        `Platform online: ${snapshot.candidates.total} candidates (${snapshot.candidates.abstained} abstained), ${snapshot.jobs.total} job matches, ${snapshot.fairness.violations_below_80} fairness alerts.`;

      const entry = recordAuditLog({
        actor_role: "recruiter",
        action: "AI_OPS_AUDIT",
        target_id: "platform",
        previous_value: null,
        new_value: `${engine} (${recommendations.length} actions)`,
        rationale: `[${reviewer}] ${summary.slice(0, 160)}`,
      });
      await syncAuditLogToSupabase(entry);

      return jsonOk({
        action,
        engine,
        latency_ms: ai?.latencyMs ?? null,
        summary,
        recommendations,
        snapshot: buildSnapshot(),
      });
    }

    throw new HttpError(400, `Unsupported action: ${action}`);
  });
}
