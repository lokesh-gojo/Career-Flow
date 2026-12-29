import { getDb } from "@/lib/server/db";
import { getGeminiDiagnostics } from "@/lib/server/gemini";
import { jsonError, jsonOk } from "@/lib/server/http";
import {
  getSupabaseSyncDiagnostics,
  isSupabaseConfigured,
  supabaseCount,
} from "@/lib/server/supabase";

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

    const supabaseConfigured = isSupabaseConfigured();
    const [sbCandidates, sbJobs, sbEsco] = supabaseConfigured
      ? await Promise.all([
          supabaseCount("candidates"),
          supabaseCount("job_matches"),
          supabaseCount("esco_skills"),
        ])
      : [null, null, null];

    return jsonOk({
      status: "ok",
      database: "sqlite",
      counts: {
        candidates: candidates.count,
        job_matches: jobs.count,
      },
      supabase: {
        configured: supabaseConfigured,
        connected: sbCandidates !== null || sbJobs !== null,
        counts: supabaseConfigured
          ? {
              candidates: sbCandidates,
              job_matches: sbJobs,
              esco_skills: sbEsco,
            }
          : null,
        sync: getSupabaseSyncDiagnostics(),
      },
      gemini: getGeminiDiagnostics(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Database healthcheck failed",
      500
    );
  }
}
