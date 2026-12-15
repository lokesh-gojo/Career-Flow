import { requireRecruiter } from "@/lib/server/auth";
import { handle, jsonOk } from "@/lib/server/http";
import { listFairnessSnapshot } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const simulateDrift = new URL(request.url).searchParams.get("simulateDrift") === "true";
    return jsonOk(listFairnessSnapshot(simulateDrift));
  });
}
