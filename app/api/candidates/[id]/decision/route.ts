import { requireRecruiter } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import { isBlindRequest, redactCandidate } from "@/lib/server/redact";
import { getCandidateById } from "@/lib/server/repositories";
import { syncCandidateToSupabase } from "@/lib/server/supabase";
import { DecisionSchema } from "@/lib/server/schemas";
import type { RecruiterDecision } from "@/lib/types";

export const runtime = "nodejs";

const STAGE_MAP: Record<RecruiterDecision, string> = {
  pending: "Pending Review",
  shortlisted: "Shortlisted • Interview Confirmed",
  more_evidence: "Requested Follow-Up Evidence",
  rejected: "Closed • Feedback Dispatched",
};

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    requireRecruiter(request);
    const { id } = await context.params;
    const body = await readJson(request, DecisionSchema);
    const candidate = getCandidateById(id);
    if (!candidate) {
      throw new HttpError(404, "Candidate not found.");
    }

    const isOverride =
      (body.decision === "more_evidence" && candidate.band === "top_band") ||
      (body.decision === "shortlisted" && candidate.band !== "top_band") ||
      (body.decision === "rejected" && candidate.band === "top_band");

    const note = (body.override_note || "").trim();
    if (isOverride && note.length < 10) {
      throw new HttpError(
        400,
        "A justification note (10+ characters) is required when overriding the AI evaluation band."
      );
    }

    getDb()
      .prepare(
        `UPDATE candidates
         SET recruiter_decision = ?, override_note = ?, stage_status = ?
         WHERE applicant_id = ?`
      )
      .run(body.decision, note || null, STAGE_MAP[body.decision], id);

    const updated = getCandidateById(id);
    if (updated) {
      await syncCandidateToSupabase(updated);
    }
    return jsonOk({
      ok: true,
      updated_at: new Date().toISOString(),
      candidate: updated && isBlindRequest(request) ? redactCandidate(updated) : updated,
    });
  });
}
