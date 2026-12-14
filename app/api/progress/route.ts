import { INITIAL_CANDIDATE_PROGRESS } from "@/lib/mock-data";
import { getDb } from "@/lib/server/db";
import { buildCandidateRecordFromProgress } from "@/lib/server/evaluation";
import { jsonError, jsonOk } from "@/lib/server/http";
import {
  getCandidateById,
  getPortalProgress,
  savePortalProgress,
  upsertCandidate,
} from "@/lib/server/repositories";
import type { CandidatePortalProgress } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    return jsonOk(getPortalProgress());
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to read progress",
      500
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<CandidatePortalProgress>;
    const current = getPortalProgress();

    const sanitizedPreview =
      body.submission?.video_preview_url?.startsWith("blob:")
        ? ""
        : body.submission?.video_preview_url ?? current.submission.video_preview_url;

    const merged: CandidatePortalProgress = {
      ...current,
      ...body,
      applicant_profile: {
        ...current.applicant_profile,
        ...(body.applicant_profile ?? {}),
      },
      submission: {
        ...current.submission,
        ...(body.submission ?? {}),
        video_preview_url: sanitizedPreview,
      },
      interview_answers: body.interview_answers ?? current.interview_answers,
    };

    let syncedCandidate = null;
    if (merged.step3_completed || merged.step4_completed) {
      const existing = merged.applicant_id
        ? getCandidateById(merged.applicant_id)
        : null;
      const generated = buildCandidateRecordFromProgress(merged, existing);
      merged.applicant_id = generated.applicant_id;
      syncedCandidate = upsertCandidate(generated);
    }

    const saved = savePortalProgress(merged);
    return jsonOk({ progress: saved, candidate: syncedCandidate });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to save progress",
      500
    );
  }
}

export async function DELETE() {
  try {
    const current = getPortalProgress();
    if (current.applicant_id) {
      const db = getDb();
      db.prepare("DELETE FROM candidates WHERE applicant_id = ?").run(
        current.applicant_id
      );
    }
    const resetState: CandidatePortalProgress = {
      ...INITIAL_CANDIDATE_PROGRESS,
      applicant_id: undefined,
    };
    savePortalProgress(resetState);
    return jsonOk({ progress: resetState });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to reset progress",
      500
    );
  }
}
