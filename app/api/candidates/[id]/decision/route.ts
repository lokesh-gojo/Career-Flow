import { requireRecruiter } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { sendHrInterviewEmail } from "@/lib/server/email";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import { isBlindRequest, redactCandidate } from "@/lib/server/redact";
import { getCandidateById, recordAuditLog } from "@/lib/server/repositories";
import { syncAuditLogToSupabase, syncCandidateToSupabase } from "@/lib/server/supabase";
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
    const actor = requireRecruiter(request);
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
    let emailNotification = null;
    if (updated) {
      await syncCandidateToSupabase(updated);
      const entry = recordAuditLog({
        actor_role: "recruiter",
        action: isOverride ? "RECRUITER_BAND_OVERRIDE" : "RECRUITER_DECISION",
        target_id: id,
        previous_value: candidate.recruiter_decision,
        new_value: body.decision,
        rationale: `[Reviewer: ${actor}]${note ? ` ${note}` : ""}`,
      });
      await syncAuditLogToSupabase(entry);

      if (body.decision === "shortlisted") {
        emailNotification = await sendHrInterviewEmail(updated);
        const mailAudit = recordAuditLog({
          actor_role: "system",
          action: emailNotification.sent
            ? "HR_INTERVIEW_EMAIL_SENT"
            : "HR_INTERVIEW_EMAIL_DRY_RUN",
          target_id: id,
          previous_value: null,
          new_value: emailNotification.mode,
          rationale: emailNotification.reason || emailNotification.subject,
        });
        await syncAuditLogToSupabase(mailAudit);
      }
    }
    return jsonOk({
      ok: true,
      updated_at: new Date().toISOString(),
      email_notification: emailNotification,
      candidate: updated && isBlindRequest(request) ? redactCandidate(updated) : updated,
    });
  });
}
