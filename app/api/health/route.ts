import { getDb } from "@/lib/server/db";
import { jsonError, jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const db = getDb();
    const candidates = db
      .prepare("SELECT COUNT(*) AS count FROM candidates")
      .get() as { count: number };
    const jobs = db
      .prepare("SELECT COUNT(*) AS count FROM job_matches")
      .get() as { count: number };

    return jsonOk({
      status: "ok",
      database: "sqlite",
      counts: {
        candidates: candidates.count,
        job_matches: jobs.count,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Database healthcheck failed",
      500
    );
  }
}
