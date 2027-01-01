import { requireRecruiter } from "@/lib/server/auth";
import {
  isEligibleForHrInterview,
  sendHrInterviewEmail,
} from "@/lib/server/email";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { getCandidateById, recordAuditLog } from "@/lib/server/repositories";
import { syncAuditLogToSupabase } from "@/lib/server/supabase";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    const reviewer = requireRecruiter(request);
    const { id } = await context.params;
    const candidate = getCandidateById(id);
    if (!candidate) {
      throw new HttpError(404, "Candidate not found.");
    }
    if (!isEligibleForHrInterview(candidate)) {
      throw new HttpError(
        400,
        "Candidate is not yet eligible for the Final HR Interview email (must be shortlisted or Top Band with no abstention)."
      );
    }

    const result = await sendHrInterviewEmail(candidate);
    const entry = recordAuditLog({
      actor_role: "recruiter",
      action: result.sent ? "HR_INTERVIEW_EMAIL_SENT" : "HR_INTERVIEW_EMAIL_DRY_RUN",
      target_id: id,
      previous_value: null,
      new_value: result.mode,
      rationale: `[Reviewer: ${reviewer}] ${result.subject}${result.reason ? ` (${result.reason})` : ""}`,
    });
    await syncAuditLogToSupabase(entry);

    return jsonOk({
      ok: true,
      email: result,
    });
  });
}
