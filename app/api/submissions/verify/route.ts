import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import {
  buildCandidateRecordFromProgress,
  isDecided,
  mergeCandidateUpdate,
} from "@/lib/server/evaluation";
import { verifyGitHubRepository } from "@/lib/server/github";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import {
  getCandidateById,
  getPortalProgress,
  savePortalProgress,
  upsertCandidate,
} from "@/lib/server/repositories";
import { syncCandidateToSupabase } from "@/lib/server/supabase";
import { SubmissionSchema } from "@/lib/server/schemas";
import type { CandidatePortalProgress } from "@/lib/types";
import { isValidGitHubRepoUrl, isValidOptionalUrl } from "@/lib/utils";

export const runtime = "nodejs";

/**
 * Step 3. URL validation is real; the four evidence checks are not implemented
 * yet (Phase 1) and are reported as "simulated" so nobody mistakes them for results.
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

    const next: CandidatePortalProgress = {
      ...current,
      step3_completed: true,
      submission: {
        github_url: githubUrl,
        live_demo_url: liveDemoUrl,
        video_filename: body.video_filename.trim(),
        video_preview_url: "",
        pipeline_completed: true,
      },
    };

    const ghCheck = await verifyGitHubRepository(githubUrl);
    const rebuilt = buildCandidateRecordFromProgress(next, existing, ghCheck);

    const candidate = mergeCandidateUpdate(existing, rebuilt);
    next.applicant_id = candidate.applicant_id;
    upsertCandidate(candidate);
    savePortalProgress(session.id, next);
    await syncCandidateToSupabase(candidate);

    return withSessionCookie(
      jsonOk({
        ok: true,
        progress: next,
        candidate,
        github_verification: ghCheck,
        checks: [
          { id: 1, name: "Privacy Shield (PII & bystander redaction)", status: "simulated" },
          { id: 2, name: "Plagiarism & Code Clone Check", status: "simulated" },
          { id: 3, name: "Speech-vs-Screen Authenticity Check", status: "simulated" },
          { id: 4, name: "STAR 60-Second Brief Generation", status: "simulated" },
        ],
      }),
      session.setCookie
    );
  });
}
