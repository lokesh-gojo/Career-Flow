#!/usr/bin/env node
/**
 * CareerFlow AI — Online Data Collector & Supabase Seeder
 *
 * Collects real live datasets from open APIs (Remotive, Arbeitnow, European Commission ESCO API)
 * and syncs them alongside CareerFlow task briefs, rubrics, candidates, fairness audits, and
 * adaptive probing questions into the live Supabase database via PostgREST.
 *
 * Usage: npm.cmd run seed:supabase
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const ROOT = process.cwd();

function loadEnvLocal() {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const SUPABASE_SECRET_KEY = (process.env.SUPABASE_SECRET_KEY || "").trim();

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || SUPABASE_URL.includes("your-project-ref")) {
  console.error("ERROR: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local or environment.");
  process.exit(1);
}

const ESCO_SEED_QUERIES = [
  { term: "PostgreSQL", track: "Full-Stack AI" },
  { term: "TypeScript", track: "Full-Stack AI" },
  { term: "React", track: "Full-Stack AI" },
  { term: "database indexing", track: "Full-Stack AI" },
  { term: "REST API", track: "Full-Stack AI" },
  { term: "unit testing", track: "Full-Stack AI" },
  { term: "Python", track: "Backend / AI Systems" },
  { term: "machine learning", track: "Backend / AI Systems" },
  { term: "artificial intelligence", track: "Backend / AI Systems" },
  { term: "information retrieval", track: "Backend / AI Systems" },
  { term: "Docker", track: "Backend / AI Systems" },
  { term: "software architecture", track: "Backend / AI Systems" },
  { term: "SQL", track: "Data Analytics & SQL" },
  { term: "data analysis", track: "Data Analytics & SQL" },
  { term: "data visualization", track: "Data Analytics & SQL" },
  { term: "data quality", track: "Data Analytics & SQL" },
  { term: "statistical analysis", track: "Data Analytics & SQL" },
  { term: "Git", track: "Cross-Track Engineering" },
  { term: "continuous integration", track: "Cross-Track Engineering" },
  { term: "application security", track: "Cross-Track Engineering" },
];

const TECH_KEYWORDS = [
  "typescript",
  "javascript",
  "react",
  "next.js",
  "nextjs",
  "node.js",
  "python",
  "fastapi",
  "postgresql",
  "postgres",
  "sql",
  "docker",
  "kubernetes",
  "ai",
  "ml",
  "llm",
  "rag",
  "data",
  "pytest",
  "tailwind",
  "aws",
  "api",
];

const ENGINEERING_TITLE_RE =
  /\b(engineer|developer|software|full[- ]?stack|backend|frontend|ai|ml|data|python|typescript|devops|platform|analyst)\b/i;

function stripHtml(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractTechTags(text, tags = []) {
  const lower = `${text} ${tags.join(" ")}`.toLowerCase();
  const matched = [];
  for (const kw of TECH_KEYWORDS) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(lower)) {
      const pretty =
        ["ai", "ml", "llm", "rag", "sql", "aws", "api"].includes(kw)
          ? kw.toUpperCase()
          : kw === "next.js" || kw === "nextjs"
          ? "Next.js"
          : kw === "node.js"
          ? "Node.js"
          : kw === "postgresql" || kw === "postgres"
          ? "PostgreSQL"
          : kw.charAt(0).toUpperCase() + kw.slice(1);
      if (!matched.includes(pretty)) matched.push(pretty);
    }
  }
  return matched.slice(0, 6);
}

function computeHybridScore(jobSkills, candidateSkills, isRemote, daysOld) {
  const candLower = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const matched = jobSkills.filter((s) => candLower.has(s.toLowerCase()));
  const missing = jobSkills.filter((s) => !candLower.has(s.toLowerCase()));

  const skillRatio = jobSkills.length > 0 ? matched.length / jobSkills.length : 0.45;
  const skillScore = Math.round(52 + skillRatio * 44);
  const semanticScore = Math.round(70 + Math.min(26, matched.length * 7));
  const preferenceScore = isRemote ? 90 : 78;
  const freshnessScore = Math.max(60, Math.round(100 - daysOld * 2));
  const total = Math.round(
    0.5 * semanticScore + 0.3 * skillScore + 0.1 * preferenceScore + 0.1 * freshnessScore
  );

  return {
    matched: matched.length > 0 ? matched : jobSkills.slice(0, 2),
    missing: missing.slice(0, 3),
    hybrid_score: {
      semantic: semanticScore,
      skill: skillScore,
      preference: preferenceScore,
      freshness: freshnessScore,
      total,
    },
  };
}

async function supabaseUpsert(table, rows, onConflict) {
  if (!rows || rows.length === 0) return 0;
  const query = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}${query}`, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase upsert failed for ${table} (HTTP ${res.status}): ${errText}`);
  }
  return rows.length;
}

async function supabaseCount(table) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}?select=*`, {
    method: "HEAD",
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      Prefer: "count=exact",
    },
  });
  if (!res.ok) return null;
  const range = res.headers.get("content-range") || "";
  const total = Number(range.split("/")[1]);
  return Number.isFinite(total) ? total : null;
}

async function collectOnlineJobs() {
  const candidateSkills = [
    "TypeScript",
    "Next.js",
    "PostgreSQL",
    "Python",
    "FastAPI",
    "SQL",
    "Docker",
    "React",
    "AI",
  ];
  const collected = [];
  const seenHashes = new Set();
  const nowMs = Date.now();
  const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

  const addJob = (provider, title, company, location, mode, salary, sourceUrl, description, tags, publishedMs) => {
    if (!title || !company || !ENGINEERING_TITLE_RE.test(title)) return;
    const dedupKey = `${title.trim().toLowerCase()}::${company.trim().toLowerCase()}`;
    const hash = crypto.createHash("sha256").update(dedupKey).digest("hex").slice(0, 16);
    if (seenHashes.has(hash)) return;
    seenHashes.add(hash);

    const jobSkills = extractTechTags(`${title} ${stripHtml(description)}`, tags);
    if (jobSkills.length === 0) return;

    const daysOld = Math.max(0, Math.floor((nowMs - publishedMs) / (1000 * 60 * 60 * 24)));
    const { matched, missing, hybrid_score } = computeHybridScore(
      jobSkills,
      candidateSkills,
      mode.toLowerCase().includes("remote"),
      daysOld
    );

    collected.push({
      id: `live-${provider}-${hash}`,
      title,
      company,
      location: location || "Remote",
      mode,
      salary_range: salary || "Competitive / Not disclosed",
      match_type: hybrid_score.total >= 84 ? "Direct Fit" : "Adjacent Opportunity",
      hybrid_score,
      matched_skills: matched,
      missing_skills: missing,
      verification_status: "Retrieved",
      source_url: sourceUrl,
      last_verified: nowStamp,
    });
  };

  const [remDev, remData, arbeitnow] = await Promise.allSettled([
    fetch("https://remotive.com/api/remote-jobs?category=software-dev&limit=25", {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: "application/json" },
    }).then((r) => (r.ok ? r.json() : null)),
    fetch("https://remotive.com/api/remote-jobs?category=data&limit=15", {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: "application/json" },
    }).then((r) => (r.ok ? r.json() : null)),
    fetch("https://www.arbeitnow.com/api/job-board-api", {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: "application/json" },
    }).then((r) => (r.ok ? r.json() : null)),
  ]);

  for (const res of [remDev, remData]) {
    if (res.status === "fulfilled" && Array.isArray(res.value?.jobs)) {
      for (const j of res.value.jobs) {
        addJob(
          "remotive",
          j.title,
          j.company_name,
          j.candidate_required_location || "Remote (Global)",
          "Remote",
          j.salary || "Not disclosed",
          j.url,
          j.description || "",
          j.tags || [],
          j.publication_date ? Date.parse(j.publication_date) : nowMs
        );
      }
    }
  }

  if (arbeitnow.status === "fulfilled" && Array.isArray(arbeitnow.value?.data)) {
    for (const j of arbeitnow.value.data.slice(0, 50)) {
      addJob(
        "arbeitnow",
        j.title,
        j.company_name,
        j.location || "Europe / Remote",
        j.remote ? "Remote" : "Hybrid / On-site",
        "Not disclosed",
        j.url,
        j.description || "",
        j.tags || [],
        j.created_at ? j.created_at * 1000 : nowMs
      );
    }
  }

  return collected.sort((a, b) => b.hybrid_score.total - a.hybrid_score.total).slice(0, 25);
}

async function collectEscoSkills() {
  const byUri = new Map();
  const batches = await Promise.allSettled(
    ESCO_SEED_QUERIES.map(async ({ term, track }) => {
      const url = `https://ec.europa.eu/esco/api/search?text=${encodeURIComponent(term)}&type=skill&language=en&limit=4`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(9000),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return [];
      const json = await res.json();
      const results = json?._embedded?.results ?? [];
      return results
        .filter((item) => item?.uri && item?.title)
        .map((item) => ({
          id: `esco-${crypto.createHash("sha256").update(item.uri).digest("hex").slice(0, 12)}`,
          uri: item.uri,
          preferred_label: item.title,
          skill_type: item.className || "Skill",
          track,
          query_term: term,
          source_url: "https://ec.europa.eu/esco/api",
          fetched_at: new Date().toISOString(),
        }));
    })
  );

  for (const res of batches) {
    if (res.status === "fulfilled") {
      for (const skill of res.value) {
        if (!byUri.has(skill.uri)) {
          byUri.set(skill.uri, skill);
        }
      }
    }
  }
  return Array.from(byUri.values());
}

function safeJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function main() {
  const dbPath = process.env.DB_PATH || path.join(ROOT, "data", "careerflow.db");
  if (!fs.existsSync(dbPath)) {
    console.error(`ERROR: Local SQLite DB not found at ${dbPath}. Start the app once (npm.cmd run dev) or hit /api/health to initialize local fixtures first.`);
    process.exit(1);
  }

  console.log("1. Collecting live job feeds (Remotive + Arbeitnow) & ESCO skills taxonomy...");
  const [liveJobs, escoSkills] = await Promise.all([collectOnlineJobs(), collectEscoSkills()]);
  console.log(`   Collected ${liveJobs.length} live jobs and ${escoSkills.length} canonical ESCO skills.`);

  const db = new DatabaseSync(dbPath);

  // Sync live jobs into local SQLite too so local & cloud stay aligned
  if (liveJobs.length > 0) {
    const upsertLocalJob = db.prepare(`
      INSERT INTO job_matches (
        id, title, company, location, mode, salary_range, match_type,
        hybrid_score_json, matched_skills_json, missing_skills_json,
        verification_status, source_url, last_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        company = excluded.company,
        location = excluded.location,
        mode = excluded.mode,
        salary_range = excluded.salary_range,
        match_type = excluded.match_type,
        hybrid_score_json = excluded.hybrid_score_json,
        matched_skills_json = excluded.matched_skills_json,
        missing_skills_json = excluded.missing_skills_json,
        verification_status = excluded.verification_status,
        source_url = excluded.source_url,
        last_verified = excluded.last_verified
    `);
    for (const job of liveJobs) {
      upsertLocalJob.run(
        job.id,
        job.title,
        job.company,
        job.location,
        job.mode,
        job.salary_range,
        job.match_type,
        JSON.stringify(job.hybrid_score),
        JSON.stringify(job.matched_skills),
        JSON.stringify(job.missing_skills),
        job.verification_status,
        job.source_url,
        job.last_verified
      );
    }
  }

  // Read all baseline & live records from local SQLite
  const taskRows = db.prepare("SELECT * FROM task_briefs").all().map((r) => ({
    id: r.id,
    title: r.title,
    track: r.track,
    mode: r.mode,
    location: r.location,
    deadline_iso: r.deadline_iso,
    estimated_hours: r.estimated_hours,
    starter_repo_url: r.starter_repo_url,
    overview: r.overview,
    tech_stack: safeJson(r.tech_stack_json, []),
    deliverables: safeJson(r.deliverables_json, []),
    rubric: safeJson(r.rubric_json, []),
  }));

  const questionRows = db.prepare("SELECT * FROM adaptive_questions ORDER BY sort_order ASC").all().map((r) => ({
    id: r.id,
    task_brief_id: "default",
    question: r.question,
    timestamp_ref: r.timestamp_ref,
    context_gap: r.context_gap,
    recommended_duration_sec: r.recommended_duration_sec,
    sort_order: r.sort_order,
  }));

  const candidateRows = db.prepare("SELECT * FROM candidates").all().map((r) => ({
    applicant_id: r.applicant_id,
    blind_label: r.blind_label,
    full_name: r.full_name,
    email: r.email,
    college: r.college,
    resume_gap_note: r.resume_gap_note,
    role_track: r.role_track,
    github_url: r.github_url,
    live_demo_url: r.live_demo_url,
    video_url: r.video_url,
    video_duration_sec: r.video_duration_sec,
    submitted_at: r.submitted_at,
    band: r.band,
    abstention_flag: Boolean(r.abstention_flag),
    abstention_reason: r.abstention_reason,
    evidence_score: r.evidence_score,
    personal_action_signal: safeJson(r.personal_action_signal_json, {}),
    risk_signals: safeJson(r.risk_signals_json, {}),
    stage_status: r.stage_status,
    recruiter_decision: r.recruiter_decision,
    override_note: r.override_note,
    star_brief: safeJson(r.star_brief_json, {}),
    timestamps: safeJson(r.timestamps_json, []),
    probing_qa: safeJson(r.probing_qa_json, []),
    counterfactuals: safeJson(r.counterfactuals_json, []),
    verified_badges: safeJson(r.verified_badges_json, []),
  }));

  const allJobRows = db.prepare("SELECT * FROM job_matches").all().map((r) => ({
    id: r.id,
    title: r.title,
    company: r.company,
    location: r.location,
    mode: r.mode,
    salary_range: r.salary_range,
    match_type: r.match_type,
    hybrid_score: safeJson(r.hybrid_score_json, {}),
    matched_skills: safeJson(r.matched_skills_json, []),
    missing_skills: safeJson(r.missing_skills_json, []),
    verification_status: r.verification_status,
    source_url: r.source_url,
    last_verified: r.last_verified,
  }));

  const proxyRows = db.prepare("SELECT * FROM fairness_proxies").all().map((r) => ({
    id: r.id,
    label: r.label,
    description: r.description,
    detected_in: r.detected_in,
    excluded: Boolean(r.excluded),
  }));

  const emergingRows = db.prepare("SELECT * FROM emerging_skills").all().map((r) => ({
    id: r.id,
    skill_name: r.skill_name,
    cluster_source: r.cluster_source,
    candidate_mentions: r.candidate_mentions,
    confidence: r.confidence,
    status: r.status,
  }));

  const rubricRows = db.prepare("SELECT * FROM rubric_drafts").all().map((r) => ({
    id: "00000000-0000-4000-8000-000000000001",
    title: "Full-Stack AI Fair Hiring Rubric",
    jd_prompt: r.jd_text,
    criteria: safeJson(r.criteria_json, []),
    warnings: safeJson(r.warnings_json, []),
    published: true,
  }));

  const cohortRows = db.prepare("SELECT scenario, cohort, applicants, pass_rate, impact_ratio, status FROM fairness_cohorts").all();
  const scarcityRows = db.prepare("SELECT skill, demand_index, supply_index, scarcity_ratio FROM skill_scarcity").all();

  console.log("2. Upserting datasets into Supabase...");
  await supabaseUpsert("task_briefs", taskRows, "id");
  await supabaseUpsert("adaptive_questions", questionRows, "id");
  await supabaseUpsert("candidates", candidateRows, "applicant_id");
  await supabaseUpsert("job_matches", allJobRows, "id");
  await supabaseUpsert("esco_skills", escoSkills, "uri");
  await supabaseUpsert("proxy_variables", proxyRows, "id");
  await supabaseUpsert("emerging_skill_clusters", emergingRows, "id");
  await supabaseUpsert("rubrics", rubricRows, "id");
  await supabaseUpsert("fairness_cohorts", cohortRows, "scenario,cohort");
  await supabaseUpsert("skill_scarcity", scarcityRows, "skill");

  console.log("3. Verifying live Supabase row counts...");
  const tables = [
    "task_briefs",
    "adaptive_questions",
    "candidates",
    "job_matches",
    "esco_skills",
    "proxy_variables",
    "emerging_skill_clusters",
    "rubrics",
    "fairness_cohorts",
    "skill_scarcity",
  ];
  const counts = await Promise.all(tables.map((tbl) => supabaseCount(tbl)));
  tables.forEach((tbl, idx) => {
    console.log(`   - ${tbl}: ${counts[idx] ?? "?"} rows`);
  });
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
