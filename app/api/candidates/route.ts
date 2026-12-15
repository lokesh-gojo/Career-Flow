import { requireRecruiter } from "@/lib/server/auth";
import { handle, jsonOk } from "@/lib/server/http";
import { isBlindRequest, redactCandidate } from "@/lib/server/redact";
import { listCandidates } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const { searchParams } = new URL(request.url);
    const band = searchParams.get("band");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const blind = isBlindRequest(request);

    let candidates = listCandidates();
    if (band && band !== "all") {
      candidates = candidates.filter((c) => c.band === band);
    }
    if (q) {
      candidates = candidates.filter((c) => {
        // In blind mode, never let a search on a name or college reveal who someone is.
        const haystack = blind
          ? `${c.blind_label} ${c.applicant_id} ${c.role_track}`
          : `${c.full_name} ${c.blind_label} ${c.applicant_id} ${c.college} ${c.role_track}`;
        return haystack.toLowerCase().includes(q);
      });
    }

    return jsonOk(blind ? candidates.map(redactCandidate) : candidates);
  });
}
