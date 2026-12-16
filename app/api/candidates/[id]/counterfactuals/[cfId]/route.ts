import { getCandidateSessionId, isRecruiter } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { isBlindRequest, redactCandidate } from "@/lib/server/redact";
import { getCandidateById, getPortalProgress } from "@/lib/server/repositories";
import { syncCandidateToSupabase } from "@/lib/server/supabase";

export const runtime = "nodejs";

function ownsApplication(request: Request, applicantId: string): boolean {
  const sessionId = getCandidateSessionId(request);
  return Boolean(sessionId && getPortalProgress(sessionId).applicant_id === applicantId);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; cfId: string }> }
) {
  return handle(async () => {
    const { id, cfId } = await context.params;
    if (!isRecruiter(request) && !ownsApplication(request, id)) {
      throw new HttpError(403, "You can only update your own feedback checklist.");
    }
    const candidate = getCandidateById(id);
    if (!candidate) {
      throw new HttpError(404, "Candidate not found.");
    }

    let found = false;
    const updated = candidate.counterfactuals.map((item) => {
      if (item.id !== cfId) return item;
      found = true;
      return { ...item, completed: !item.completed };
    });
    if (!found) {
      throw new HttpError(404, "Counterfactual item not found.");
    }

    getDb()
      .prepare("UPDATE candidates SET counterfactuals_json = ? WHERE applicant_id = ?")
      .run(JSON.stringify(updated), id);

    const fresh = getCandidateById(id);
    if (fresh) {
      await syncCandidateToSupabase(fresh);
    }
    const blind = isBlindRequest(request) && isRecruiter(request);
    return jsonOk({ ok: true, candidate: fresh && blind ? redactCandidate(fresh) : fresh });
  });
}
