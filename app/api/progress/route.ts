import {
  ensureCandidateSession,
  withSessionCookie,
} from "@/lib/server/auth";
import {
  buildCandidateRecordFromProgress,
  deriveProgress,
  mergeCandidateUpdate,
} from "@/lib/server/evaluation";
import { handle, jsonOk, readJson } from "@/lib/server/http";
import {
  deleteCandidate,
  deletePortalProgress,
  getCandidateById,
  getPortalProgress,
  savePortalProgress,
  upsertCandidate,
} from "@/lib/server/repositories";
import {
  deleteCandidateFromSupabase,
  syncCandidateToSupabase,
} from "@/lib/server/supabase";
import { ProgressPatchSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    return withSessionCookie(jsonOk(getPortalProgress(session.id)), session.setCookie);
  });
}

export async function PUT(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const patch = await readJson(request, ProgressPatchSchema);
    const current = getPortalProgress(session.id);
    const next = deriveProgress(current, patch);

    let candidate = null;
    if (next.step3_completed && next.applicant_id) {
      const existing = getCandidateById(next.applicant_id);
      const merged = mergeCandidateUpdate(existing, buildCandidateRecordFromProgress(next, existing));
      candidate = merged === existing ? existing : upsertCandidate(merged);
      if (candidate && candidate !== existing) {
        await syncCandidateToSupabase(candidate);
      }
    }

    const saved = savePortalProgress(session.id, next);
    return withSessionCookie(jsonOk({ progress: saved, candidate }), session.setCookie);
  });
}

/** Withdraw: removes only the caller's own application and progress. */
export async function DELETE(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const current = getPortalProgress(session.id);
    if (current.applicant_id) {
      deleteCandidate(current.applicant_id);
      await deleteCandidateFromSupabase(current.applicant_id);
    }
    deletePortalProgress(session.id);
    return withSessionCookie(
      jsonOk({ progress: getPortalProgress(session.id) }),
      session.setCookie
    );
  });
}
