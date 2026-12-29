import { requireRecruiter } from "@/lib/server/auth";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import { gradeTaskAndRepo } from "@/lib/server/repo-grader";
import {
  getCandidateById,
  getLatestGradingRun,
  recordAuditLog,
  saveGradingRun,
  upsertCandidate,
} from "@/lib/server/repositories";
import { GraderRunSchema } from "@/lib/server/schemas";
import {
  syncAuditLogToSupabase,
  syncCandidateToSupabase,
  syncGradingRunToSupabase,
} from "@/lib/server/supabase";
import { isValidGitHubRepoUrl, isValidOptionalUrl } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const { searchParams } = new URL(request.url);
    const applicantId = (searchParams.get("applicant_id") || "").trim();
    if (!applicantId) {
      throw new HttpError(400, "Query parameter 'applicant_id' is required.");
    }
    const latest = getLatestGradingRun(applicantId);
    if (!latest) {
      throw new HttpError(404, "No grading run found for this candidate yet.");
    }
    return jsonOk(latest);
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const actor = requireRecruiter(request);
    const body = await readJson(request, GraderRunSchema);

    if (!isValidGitHubRepoUrl(body.github_url)) {
      throw new HttpError(400, "Enter a valid public GitHub repository URL.");
    }
    if (!isValidOptionalUrl(body.live_demo_url || "")) {
      throw new HttpError(400, "Live Demo URL must start with https:// or http://.");
    }

    const existing = body.applicant_id
      ? getCandidateById(body.applicant_id)
      : null;

    const transcriptFallback = existing
      ? [
          existing.star_brief.situation_task.summary,
          existing.star_brief.personal_action.summary,
          ...existing.probing_qa.map((q) => q.answer_summary),
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

    const answeredCount = existing
      ? existing.probing_qa.filter((q) => q.verified_ownership).length
      : 3;

    const run = await gradeTaskAndRepo({
      applicantId: existing?.applicant_id ?? body.applicant_id ?? null,
      roleTrack: body.role_track || existing?.role_track || "Full-Stack AI",
      githubUrl: body.github_url.trim(),
      liveDemoUrl: body.live_demo_url?.trim(),
      videoDurationSec: body.video_duration_sec ?? existing?.video_duration_sec,
      videoTelemetry: body.video_telemetry,
      transcriptFallback,
      answeredCount,
      totalQuestions: existing?.probing_qa.length || 3,
    });

    saveGradingRun(run);
    await syncGradingRunToSupabase(run);

    if (existing) {
      const updated = {
        ...existing,
        commit_sha: run.commit_sha ?? existing.commit_sha,
        github_verified: run.repo_signals.exists ?? existing.github_verified,
        band: existing.recruiter_decision === "pending" ? run.band : existing.band,
        abstention_flag:
          existing.recruiter_decision === "pending"
            ? run.abstention_flag
            : existing.abstention_flag,
        abstention_reason:
          existing.recruiter_decision === "pending"
            ? run.abstention_reason ?? undefined
            : existing.abstention_reason,
        evidence_score:
          existing.recruiter_decision === "pending"
            ? run.overall_score
            : existing.evidence_score,
        risk_signals: {
          ...existing.risk_signals,
          speech_screen_consistency: run.video_monitor.speech_screen_consistency,
          authenticity_notes: `${run.grading_engine} inspected ${run.repo_signals.file_count} files (${run.repo_signals.test_file_count} tests); Privacy Shield: ${run.video_monitor.privacy_shield_status}.`,
        },
        timestamps: run.video_monitor.cited_claims,
        star_brief: run.video_monitor.ai_star_summary
          ? {
              situation_task: {
                ...existing.star_brief.situation_task,
                summary: run.video_monitor.ai_star_summary.situation_task,
                claims: run.video_monitor.cited_claims.slice(0, 1),
              },
              personal_action: {
                ...existing.star_brief.personal_action,
                summary: run.video_monitor.ai_star_summary.personal_action,
                claims: run.video_monitor.cited_claims.slice(1, 3),
              },
              measurable_result: {
                ...existing.star_brief.measurable_result,
                summary: run.video_monitor.ai_star_summary.measurable_result,
                claims: run.video_monitor.cited_claims.slice(-1),
              },
            }
          : existing.star_brief,
      };
      upsertCandidate(updated);
      await syncCandidateToSupabase(updated);

      const entry = recordAuditLog({
        actor_role: "recruiter",
        action: "AI_GRADER_RERUN",
        target_id: existing.applicant_id,
        previous_value: existing.evidence_score !== null ? String(existing.evidence_score) : "abstained",
        new_value: run.overall_score !== null ? String(run.overall_score) : "abstained",
        rationale: `[Reviewer: ${actor}] Engine: ${run.grading_engine}; Band: ${run.band}`,
      });
      await syncAuditLogToSupabase(entry);
    }

    return jsonOk({ ok: true, grading_run: run });
  });
}
