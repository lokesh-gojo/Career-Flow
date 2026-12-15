import { requireRecruiter } from "@/lib/server/auth";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { isBlindRequest, redactCandidate } from "@/lib/server/redact";
import { getCandidateById } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    requireRecruiter(request);
    const { id } = await context.params;
    const candidate = getCandidateById(id);
    if (!candidate) {
      throw new HttpError(404, "Candidate submission not found.");
    }
    return jsonOk(isBlindRequest(request) ? redactCandidate(candidate) : candidate);
  });
}
