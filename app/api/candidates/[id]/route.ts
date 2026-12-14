import { jsonError, jsonOk } from "@/lib/server/http";
import { getCandidateById } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const candidate = getCandidateById(id);
    if (!candidate) {
      return jsonError("Candidate submission not found.", 404);
    }
    return jsonOk(candidate);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load candidate",
      500
    );
  }
}
