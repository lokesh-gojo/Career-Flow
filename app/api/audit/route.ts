import { requireRecruiter } from "@/lib/server/auth";
import { handle, jsonOk } from "@/lib/server/http";
import { listAuditLogs } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitParam) ? Math.min(200, Math.max(1, Math.floor(limitParam))) : 50;
    return jsonOk(listAuditLogs(limit));
  });
}
