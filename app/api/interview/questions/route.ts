import { jsonError, jsonOk } from "@/lib/server/http";
import { listAdaptiveQuestions } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET() {
  try {
    return jsonOk(listAdaptiveQuestions());
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load adaptive questions",
      500
    );
  }
}
