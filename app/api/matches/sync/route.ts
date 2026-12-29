import { handle, jsonOk } from "@/lib/server/http";
import { syncLiveJobsFromPublicApis } from "@/lib/server/live-jobs";
import { listJobMatches } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await request.json().catch(() => ({}))) as {
      skills?: string[];
    };
    const result = await syncLiveJobsFromPublicApis(
      Array.isArray(body.skills) && body.skills.length > 0
        ? body.skills
        : undefined
    );
    return jsonOk({
      ok: true,
      synced: result.synced,
      duplicates_removed: result.duplicates_removed,
      sources: result.sources,
      provider_status: result.provider_status,
      matches: listJobMatches(),
    });
  });
}
