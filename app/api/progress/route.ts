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
  recordAuditLog,
  savePortalProgress,
  upsertCandidate,
} from "@/lib/server/repositories";
import {
  deleteCandidateFromSupabase,
  syncAuditLogToSupabase,
  syncCandidateToSupabase,
} from "@/lib/server/supabase";
import { ProgressPatchSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const progress = getPortalProgress(session.id);
    const isExport = new URL(request.url).searchParams.get("export") === "true";
    if (isExport) {
      const candidate = progress.applicant_id
        ? getCandidateById(progress.applicant_id)
        : null;
      const exportPayload = {
        exported_at: new Date().toISOString(),
        compliance_notice: "DPDP Act 2023 Portable Personal Data Export",
        applicant_id: progress.applicant_id ?? null,
        progress,
        evaluation_record: candidate,
      };
      const res = new Response(JSON.stringify(exportPayload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="careerflow-dpdp-export-${progress.applicant_id || "draft"}.json"`,
        },
      });
      return withSessionCookie(res, session.setCookie);
    }
    return withSessionCookie(jsonOk(progress), session.setCookie);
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
      const entry = recordAuditLog({
        actor_role: "candidate",
        action: "DPDP_DATA_ERASURE",
        target_id: current.applicant_id,
        previous_value: "active",
        new_value: "deleted",
        rationale: "Candidate exercised DPDP Act 2023 right to erasure.",
      });
      await syncAuditLogToSupabase(entry);
    }
    deletePortalProgress(session.id);
    return withSessionCookie(
      jsonOk({ progress: getPortalProgress(session.id) }),
      session.setCookie
    );
  });
}
