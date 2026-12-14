import { jsonError, jsonOk } from "@/lib/server/http";
import { listCandidates } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const band = searchParams.get("band");
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    let candidates = listCandidates();
    if (band && band !== "all") {
      candidates = candidates.filter((c) => c.band === band);
    }
    if (q) {
      candidates = candidates.filter((c) =>
        `${c.full_name} ${c.blind_label} ${c.applicant_id} ${c.college} ${c.role_track}`
          .toLowerCase()
          .includes(q)
      );
    }

    return jsonOk(candidates);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to list candidates",
      500
    );
  }
}
