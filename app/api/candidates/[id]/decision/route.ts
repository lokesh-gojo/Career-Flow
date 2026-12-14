import { getDb } from "@/lib/server/db";
import { jsonError, jsonOk } from "@/lib/server/http";
import { getCandidateById } from "@/lib/server/repositories";
import type { RecruiterDecision } from "@/lib/types";

export const runtime = "nodejs";

const VALID_DECISIONS: RecruiterDecision[] = [
  "pending",
  "shortlisted",
  "more_evidence",
  "rejected",
];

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
  try {
    const { id } = await context.params;
    const candidate = getCandidateById(id);
    if (!candidate) {
      return jsonError("Candidate not found.", 404);
    }

    const body = (await request.json()) as {
      decision?: RecruiterDecision;
      override_note?: string;
    };

    if (!body.decision || !VALID_DECISIONS.includes(body.decision)) {
      return jsonError("Invalid recruiter decision.", 400);
    }

    const isOverride =
      (body.decision === "more_evidence" && candidate.band === "top_band") ||
      (body.decision === "shortlisted" && candidate.band !== "top_band") ||
      (body.decision === "rejected" && candidate.band === "top_band");

    const note = (body.override_note || "").trim();
    if (isOverride && note.length < 10) {
      return jsonError(
        "A justification note (10+ characters) is required when overriding the AI evaluation band.",
        400
      );
    }

    const nextStage = STAGE_MAP[body.decision];
    const finalNote = note || candidate.override_note || null;

    const db = getDb();
    db.prepare(
      `UPDATE candidates
       SET recruiter_decision = ?, override_note = ?, stage_status = ?
       WHERE applicant_id = ?`
    ).run(body.decision, finalNote, nextStage, id);

    const updated = getCandidateById(id);
    return jsonOk({
      ok: true,
      updated_at: new Date().toISOString(),
      candidate: updated,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to save recruiter decision",
      500
    );
  }
}
