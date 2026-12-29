import type {
  AuditLogEntry,
  BiasWarning,
  CandidateRecord,
  CareerFlowJobMatch,
  EmergingSkillCluster,
  GradingRunResult,
  ProxyVariableToggle,
  RubricCriterion,
} from "@/lib/types";

export interface SupabaseConfig {
  url: string;
  secretKey: string;
}

const syncDiagnostics = {
  lastSyncAt: null as string | null,
  lastError: null as string | null,
  failedCount: 0,
};

export function getSupabaseSyncDiagnostics() {
  return { ...syncDiagnostics };
}

export const DEFAULT_RUBRIC_UUID = "00000000-0000-4000-8000-000000000001";

export function getSupabaseConfig(): SupabaseConfig | null {
  if (process.env.VITEST) return null;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const secretKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!url || !secretKey || url.includes("your-project-ref")) {
    return null;
  }
  return { url, secretKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export async function supabaseSelect<T = Record<string, unknown>>(
  table: string,
  query = "select=*&limit=100"
): Promise<T[] | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}?${query}`, {
      method: "GET",
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T[];
  } catch {
    return null;
  }
}

export async function supabaseUpsert<T extends object>(
  table: string,
  rows: T[],
  onConflict?: string
): Promise<{ ok: boolean; count: number; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg || rows.length === 0) {
    return { ok: false, count: 0, error: cfg ? "No rows" : "Not configured" };
  }

  try {
    const query = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
    const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}${query}`, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(rows),
    });

    if (!res.ok) {
      const msg = await res.text().catch(() => res.statusText);
      const errText = `HTTP ${res.status}: ${msg.slice(0, 200)}`;
      syncDiagnostics.lastError = `${table}: ${errText}`;
      syncDiagnostics.failedCount += 1;
      console.warn(`[supabase] upsert failed on ${table}: ${errText}`);
      return { ok: false, count: 0, error: errText };
    }
    syncDiagnostics.lastSyncAt = new Date().toISOString();
    syncDiagnostics.lastError = null;
    return { ok: true, count: rows.length };
  } catch (err) {
    const errText = err instanceof Error ? err.message : "Supabase request failed";
    syncDiagnostics.lastError = `${table}: ${errText}`;
    syncDiagnostics.failedCount += 1;
    console.warn(`[supabase] upsert exception on ${table}: ${errText}`);
    return {
      ok: false,
      count: 0,
      error: errText,
    };
  }
}

export async function supabaseDelete(
  table: string,
  filterQuery: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) return { ok: false, error: "Not configured" };
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}?${filterQuery}`, {
      method: "DELETE",
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
      },
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => res.statusText);
      return { ok: false, error: `HTTP ${res.status}: ${msg.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Supabase delete failed",
    };
  }
}

export async function supabaseCount(table: string): Promise<number | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}?select=*`, {
      method: "HEAD",
      signal: AbortSignal.timeout(5000),
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
        Prefer: "count=exact",
      },
    });
    if (!res.ok) return null;
    const contentRange = res.headers.get("content-range") || "";
    const totalStr = contentRange.split("/")[1];
    const total = totalStr ? Number(totalStr) : NaN;
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}

export function toSupabaseJobMatchRow(job: CareerFlowJobMatch): Record<string, unknown> {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    mode: job.mode,
    salary_range: job.salary_range,
    match_type: job.match_type,
    hybrid_score: job.hybrid_score,
    matched_skills: job.matched_skills,
    missing_skills: job.missing_skills,
    verification_status: job.verification_status,
    source_url: job.source_url,
    last_verified: job.last_verified,
  };
}

export function toSupabaseCandidateRow(record: CandidateRecord): Record<string, unknown> {
  return {
    applicant_id: record.applicant_id,
    blind_label: record.blind_label,
    full_name: record.full_name,
    email: record.email,
    college: record.college,
    resume_gap_note: record.resume_gap_note ?? null,
    role_track: record.role_track,
    github_url: record.github_url,
    live_demo_url: record.live_demo_url ?? null,
    video_url: record.video_url,
    video_duration_sec: record.video_duration_sec,
    submitted_at: record.submitted_at,
    band: record.band,
    abstention_flag: record.abstention_flag,
    abstention_reason: record.abstention_reason ?? null,
    evidence_score: record.evidence_score ?? null,
    personal_action_signal: record.personal_action_signal,
    risk_signals: {
      ...record.risk_signals,
      ...(record.commit_sha ? { commit_sha: record.commit_sha } : {}),
      ...(record.github_verified !== undefined
        ? { github_verified: record.github_verified }
        : {}),
    },
    stage_status: record.stage_status,
    recruiter_decision: record.recruiter_decision,
    override_note: record.override_note ?? null,
    star_brief: record.star_brief,
    timestamps: record.timestamps,
    probing_qa: record.probing_qa,
    counterfactuals: record.counterfactuals,
    verified_badges: record.verified_badges,
  };
}

export async function syncCandidateToSupabase(record: CandidateRecord): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseUpsert("candidates", [toSupabaseCandidateRow(record)], "applicant_id");
}

export async function deleteCandidateFromSupabase(applicantId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseDelete("candidates", `applicant_id=eq.${encodeURIComponent(applicantId)}`);
}

export async function syncProxyToSupabase(proxy: ProxyVariableToggle): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseUpsert("proxy_variables", [proxy], "id");
}

export async function syncEmergingSkillToSupabase(skill: EmergingSkillCluster): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseUpsert("emerging_skill_clusters", [skill], "id");
}

export async function syncRubricToSupabase(draft: {
  jd_text: string;
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseUpsert(
    "rubrics",
    [
      {
        id: DEFAULT_RUBRIC_UUID,
        title: "Full-Stack AI Fair Hiring Rubric",
        jd_prompt: draft.jd_text,
        criteria: draft.criteria,
        warnings: draft.warnings,
        published: true,
      },
    ],
    "id"
  );
}

export async function syncAuditLogToSupabase(entry: AuditLogEntry): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseUpsert("audit_logs", [entry], "id");
}

export async function syncGradingRunToSupabase(run: GradingRunResult): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await supabaseUpsert(
    "grading_runs",
    [
      {
        id: run.id,
        applicant_id: run.applicant_id,
        role_track: run.role_track,
        github_url: run.github_url,
        commit_sha: run.commit_sha,
        live_demo_url: run.live_demo_url,
        grading_engine: run.grading_engine,
        abstention_flag: run.abstention_flag,
        abstention_reason: run.abstention_reason,
        overall_score: run.overall_score,
        band: run.band,
        prompt_injection_detected: run.prompt_injection_detected,
        prompt_injection_notes: run.prompt_injection_notes,
        repo_signals: run.repo_signals,
        video_monitor: run.video_monitor,
        rubric_breakdown: run.rubric_breakdown,
        missing_evidence: run.missing_evidence,
        created_at: run.created_at,
      },
    ],
    "id"
  );
}
