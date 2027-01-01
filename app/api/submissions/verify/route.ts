import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import {
  buildCandidateRecordFromProgress,
  isDecided,
  isValidAnswer,
  mergeCandidateUpdate,
} from "@/lib/server/evaluation";
import { verifyGitHubRepository } from "@/lib/server/github";
import { checkCrossSubmissionSimilarity } from "@/lib/server/plagiarism";
import { gradeTaskAndRepo } from "@/lib/server/repo-grader";
import { scanCandidateSubmissionForMalware } from "@/lib/server/security-scan";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import {
  getCandidateById,
  getPortalProgress,
  listAdaptiveQuestions,
  listCandidates,
  recordAuditLog,
  saveGradingRun,
  savePortalProgress,
  upsertCandidate,
} from "@/lib/server/repositories";
import { SubmissionSchema } from "@/lib/server/schemas";
import {
  syncAuditLogToSupabase,
  syncCandidateToSupabase,
  syncGradingRunToSupabase,
} from "@/lib/server/supabase";
import type { CandidatePortalProgress } from "@/lib/types";
import { isValidGitHubRepoUrl, isValidOptionalUrl } from "@/lib/utils";

export const runtime = "nodejs";

/**
 * Step 3: URL validation, live GitHub commit/tree verification, AI Task & Repo
 * Grader, and AI Walkthrough Video Monitor.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const body = await readJson(request, SubmissionSchema);
    const githubUrl = body.github_url.trim();
    const liveDemoUrl = (body.live_demo_url ?? "").trim();

    const current = getPortalProgress(session.id);
    if (!current.step1_completed) {
      throw new HttpError(400, "Complete Step 1 (application and AI consent) before submitting.");
    }
    if (!current.step2_completed) {
      throw new HttpError(400, "Review the Step 2 task brief and mark it ready before submitting.");
    }
    const existing = current.applicant_id ? getCandidateById(current.applicant_id) : null;
    if (existing && isDecided(existing)) {
      throw new HttpError(
        409,
        "A recruiter has already reviewed your submission, so it can no longer be changed."
      );
    }
    if (!isValidGitHubRepoUrl(githubUrl)) {
      throw new HttpError(
        400,
        "Enter a valid GitHub repository URL (e.g., https://github.com/username/repo-name)."
      );
    }
    if (!isValidOptionalUrl(liveDemoUrl)) {
      throw new HttpError(400, "Live Demo URL must start with https:// or http://.");
    }

    const resolvedDuration =
      body.video_duration_sec ?? body.video_telemetry?.duration_sec;

    const next: CandidatePortalProgress = {
      ...current,
      step3_completed: true,
      submission: {
        github_url: githubUrl,
        live_demo_url: liveDemoUrl,
        video_filename: body.video_filename.trim(),
        video_preview_url: "",
        video_duration_sec: resolvedDuration,
        video_telemetry: body.video_telemetry,
        pipeline_completed: true,
      },
    };

    const ghCheck = await verifyGitHubRepository(githubUrl);
    const rebuilt = buildCandidateRecordFromProgress(next, existing, ghCheck);
    const candidate = mergeCandidateUpdate(existing, rebuilt);
    next.applicant_id = candidate.applicant_id;

    const questions = listAdaptiveQuestions(candidate.role_track);
    const answeredCount = questions.filter((q) =>
      isValidAnswer(next.interview_answers[q.id])
    ).length;

    const gradingRun = await gradeTaskAndRepo({
      applicantId: candidate.applicant_id,
      roleTrack: candidate.role_track,
      githubUrl,
      liveDemoUrl: liveDemoUrl || undefined,
      videoFilename: body.video_filename.trim(),
      videoDurationSec: resolvedDuration ?? candidate.video_duration_sec,
      videoTelemetry: body.video_telemetry,
      transcriptFallback: current.applicant_profile.motivation,
      answeredCount,
      totalQuestions: questions.length,
    });

    if (gradingRun.video_monitor.cited_claims.length > 0 && !isDecided(candidate)) {
      candidate.timestamps = gradingRun.video_monitor.cited_claims;
      candidate.risk_signals.speech_screen_consistency =
        gradingRun.video_monitor.speech_screen_consistency;
      if (gradingRun.video_monitor.ai_star_summary) {
        const aiStar = gradingRun.video_monitor.ai_star_summary;
        candidate.star_brief = {
          situation_task: {
            ...candidate.star_brief.situation_task,
            summary: aiStar.situation_task,
            claims: gradingRun.video_monitor.cited_claims.slice(0, 1),
          },
          personal_action: {
            ...candidate.star_brief.personal_action,
            summary: aiStar.personal_action,
            claims: gradingRun.video_monitor.cited_claims.slice(1, 3),
          },
          measurable_result: {
            ...candidate.star_brief.measurable_result,
            summary: aiStar.measurable_result,
            claims: gradingRun.video_monitor.cited_claims.slice(-1),
          },
        };
      }
      if (gradingRun.missing_evidence.length > 0 && !candidate.abstention_flag) {
        candidate.counterfactuals = gradingRun.missing_evidence.map((action, idx) => ({
          id: `cf-grd-${idx + 1}`,
          criterion: gradingRun.rubric_breakdown[idx]?.criterion_name || "Rubric Proof",
          current_status: "partial" as const,
          action_needed: action,
          expected_band_gain: "+5–8 pts",
          completed: false,
        }));
      }
    }

    // Cross-submission similarity check against existing cohort records
    const simResult = checkCrossSubmissionSimilarity({
      applicantId: candidate.applicant_id,
      githubUrl,
      fingerprintText: [
        candidate.role_track,
        body.video_telemetry?.walkthrough_transcript || "",
        gradingRun.repo_signals.inspected_files.join(" "),
        candidate.star_brief?.personal_action?.summary || "",
      ].join(" "),
      cohort: listCandidates(),
    });
    candidate.risk_signals.code_similarity_pct = simResult.similarity_pct;
    candidate.risk_signals.pgvector_nearest_repo = simResult.nearest_repo;

    // Static + AI malware, secret-leak & unsafe-code security scan
    const securityReport = await scanCandidateSubmissionForMalware({
      files: gradingRun.repo_signals.inspected_files.map((fp) => ({
        path: fp,
        content: "",
      })),
      transcript: [
        body.video_telemetry?.walkthrough_transcript || "",
        current.applicant_profile.motivation || "",
        ...gradingRun.prompt_injection_notes,
      ]
        .filter(Boolean)
        .join("\n"),
      githubUrl,
      liveDemoUrl: liveDemoUrl || undefined,
    });

    if (securityReport.risk_level === "blocked") {
      candidate.band = "human_review";
      candidate.abstention_flag = true;
      candidate.abstention_reason = securityReport.summary;
    }

    upsertCandidate(candidate);
    savePortalProgress(session.id, next);
    saveGradingRun(gradingRun);
    await Promise.all([
      syncCandidateToSupabase(candidate),
      syncGradingRunToSupabase(gradingRun),
    ]);

    const auditEntry = recordAuditLog({
      actor_role: "candidate",
      action: "SUBMISSION_VERIFIED",
      target_id: candidate.applicant_id,
      previous_value: existing?.stage_status ?? null,
      new_value: candidate.stage_status,
      rationale: `${ghCheck.note} Grader: ${gradingRun.grading_engine}`,
    });
    await syncAuditLogToSupabase(auditEntry);

    const isVitest = Boolean(process.env.VITEST);
    const checks = [
      {
        id: 1,
        name: "Privacy Shield (PII & secret pattern scan)",
        status: isVitest
          ? "simulated"
          : gradingRun.video_monitor.privacy_shield_status === "Clean"
          ? "verified"
          : "flagged",
      },
      {
        id: 2,
        name: "AI Task & Repo Grader (commit & rubric inspection)",
        status: isVitest
          ? "simulated"
          : gradingRun.repo_signals.exists === false || gradingRun.prompt_injection_detected
          ? "flagged"
          : gradingRun.repo_signals.exists === true
          ? "verified"
          : "partial",
      },
      {
        id: 3,
        name: "AI Video Monitor (scene transitions & ownership)",
        status: isVitest
          ? "simulated"
          : body.video_telemetry?.monitor_engine === "browser-media-analyzer"
          ? "verified"
          : "simulated",
      },
      {
        id: 4,
        name: "STAR Brief & Timestamp Citation Engine",
        status: isVitest
          ? "simulated"
          : gradingRun.grading_engine !== "deterministic-repo-grader-v1"
          ? "verified"
          : "simulated",
      },
    ];

    return withSessionCookie(
      jsonOk({
        ok: true,
        progress: next,
        candidate,
        github_verification: ghCheck,
        grading_run: gradingRun,
        security_report: securityReport,
        checks,
      }),
      session.setCookie
    );
  });
}
