import { jsonError, jsonOk } from "@/lib/server/http";
import { listJobMatches } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const matchType = searchParams.get("match_type");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    let matches = listJobMatches();
    if (matchType && matchType !== "all") {
      matches = matches.filter((m) => m.match_type === matchType);
    }
    if (q) {
      matches = matches.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.company.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q) ||
          m.matched_skills.some((s) => s.toLowerCase().includes(q)) ||
          m.missing_skills.some((s) => s.toLowerCase().includes(q))
      );
    }
    return jsonOk(matches);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to fetch job matches",
      500
    );
  }
}
