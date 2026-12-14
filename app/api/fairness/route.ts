import { jsonError, jsonOk } from "@/lib/server/http";
import { listFairnessSnapshot } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const simulateDrift = searchParams.get("simulateDrift") === "true";
    return jsonOk(listFairnessSnapshot(simulateDrift));
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load fairness audit",
      500
    );
  }
}
