import { getCandidateSessionId } from "@/lib/server/auth";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { getCandidateById, getPortalProgress } from "@/lib/server/repositories";

export const runtime = "nodejs";

/** The signed-in candidate's own evaluation record. */
export async function GET(request: Request) {
  return handle(async () => {
    const sessionId = getCandidateSessionId(request);
    const applicantId = sessionId ? getPortalProgress(sessionId).applicant_id : undefined;
    const candidate = applicantId ? getCandidateById(applicantId) : null;
    if (!candidate) {
      throw new HttpError(404, "You have not submitted a proof-of-work task yet.");
    }
    return jsonOk(candidate);
  });
}
