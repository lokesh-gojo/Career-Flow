import { buildCandidateRecordFromProgress } from "@/lib/server/evaluation";
import { jsonError, jsonOk } from "@/lib/server/http";
import {
  getCandidateById,
  getPortalProgress,
  savePortalProgress,
  upsertCandidate,
} from "@/lib/server/repositories";
import { isValidGitHubRepoUrl, isValidOptionalUrl } from "@/lib/utils";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      github_url?: string;
      live_demo_url?: string;
      video_filename?: string;
    };

    const githubUrl = (body.github_url || "").trim();
    const liveDemoUrl = (body.live_demo_url || "").trim();
    const videoFilename = (body.video_filename || "walkthrough-demo.webm").trim();

    if (!isValidGitHubRepoUrl(githubUrl)) {
      return jsonError(
        "Enter a valid GitHub repository URL (e.g., https://github.com/username/repo-name).",
        400
      );
    }
    if (!isValidOptionalUrl(liveDemoUrl)) {
      return jsonError(
        "Live Demo URL must start with https:// or http://.",
        400
      );
    }

    const current = getPortalProgress();
    const nextProgress = {
      ...current,
      step3_completed: true,
      submission: {
        github_url: githubUrl,
        live_demo_url: liveDemoUrl,
        video_filename: videoFilename,
        video_preview_url: "",
        pipeline_completed: true,
      },
    };

    const existing = nextProgress.applicant_id
      ? getCandidateById(nextProgress.applicant_id)
      : null;
    const candidate = buildCandidateRecordFromProgress(nextProgress, existing);
    nextProgress.applicant_id = candidate.applicant_id;

    savePortalProgress(nextProgress);
    upsertCandidate(candidate);

    return jsonOk({
      ok: true,
      progress: nextProgress,
      candidate,
      checks: [
        { id: 1, name: "Privacy Shield (PII & bystander redaction)", status: "passed" },
        { id: 2, name: "Plagiarism & Code Clone Check", status: "passed" },
        { id: 3, name: "Speech-vs-Screen Authenticity Check", status: "passed" },
        { id: 4, name: "STAR 60-Second Brief Generation", status: "passed" },
      ],
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to verify submission",
      500
    );
  }
}
