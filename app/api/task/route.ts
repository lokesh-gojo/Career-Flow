import { jsonError, jsonOk } from "@/lib/server/http";
import { getTaskBrief } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET() {
  try {
    return jsonOk(getTaskBrief());
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load task brief",
      500
    );
  }
}
