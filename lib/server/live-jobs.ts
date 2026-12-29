import crypto from "node:crypto";
import { isValidOptionalUrl } from "@/lib/utils";
import { getDb } from "./db";
import { isSupabaseConfigured, supabaseUpsert, toSupabaseJobMatchRow } from "./supabase";
import type { CareerFlowJobMatch } from "@/lib/types";

const TECH_KEYWORDS = [
  "typescript",
  "javascript",
  "react",
  "next.js",
  "nextjs",
  "node.js",
  "python",
  "fastapi",
  "django",
  "flask",
  "postgresql",
  "postgres",
  "sql",
  "redis",
  "graphql",
  "docker",
  "kubernetes",
  "git",
  "linux",
  "ci/cd",
  "ai",
  "ml",
  "llm",
  "rag",
  "pytorch",
  "tensorflow",
  "pandas",
  "data",
  "pytest",
  "vitest",
  "playwright",
  "tailwind",
  "aws",
  "api",
];

const ENGINEERING_TITLE_RE =
  /\b(engineer|developer|software|full[- ]?stack|backend|frontend|ai|ml|data|python|typescript|devops|platform)\b/i;

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractTechTags(text: string, tags: string[] = []): string[] {
  const lower = `${text} ${tags.join(" ")}`.toLowerCase();
  const matched: string[] = [];
  for (const kw of TECH_KEYWORDS) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(lower)) {
      const pretty =
        kw === "ai" || kw === "ml" || kw === "llm" || kw === "rag" || kw === "sql" || kw === "aws" || kw === "api"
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

function computeHybridScore(
  jobSkills: string[],
  candidateSkills: string[],
  isRemote: boolean,
  daysOld: number
) {
  const candLower = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const matched = jobSkills.filter((s) => candLower.has(s.toLowerCase()));
  const missing = jobSkills.filter((s) => !candLower.has(s.toLowerCase()));

  const skillRatio =
    jobSkills.length > 0 ? matched.length / jobSkills.length : 0.45;
  const skillScore = Math.round(52 + skillRatio * 44);
  const semanticScore = Math.round(70 + Math.min(26, matched.length * 7));
  const preferenceScore = isRemote ? 90 : 78;
  const freshnessScore = Math.max(60, Math.round(100 - daysOld * 2));

  const total = Math.round(
    0.5 * semanticScore +
      0.3 * skillScore +
      0.1 * preferenceScore +
      0.1 * freshnessScore
  );

  return {
    matched,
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

function normalizeDedupText(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|gmbh|pvt|limited)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  candidate_required_location?: string;
  salary?: string;
  publication_date?: string;
  description?: string;
  tags?: string[];
}

interface ArbeitnowJob {
  slug: string;
  url: string;
  title: string;
  company_name: string;
  location?: string;
  remote?: boolean;
  created_at?: number;
  description?: string;
  tags?: string[];
}

interface JobicyJob {
  id?: number;
  url?: string;
  jobTitle?: string;
  companyName?: string;
  jobGeo?: string;
  jobType?: string[];
  annualSalaryMin?: string;
  annualSalaryMax?: string;
  salaryCurrency?: string;
  pubDate?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  jobIndustry?: string[];
}

export interface ProviderSyncStatus {
  ok: boolean;
  count: number;
  error?: string;
}

export async function syncLiveJobsFromPublicApis(
  candidateSkills: string[] = ["TypeScript", "Next.js", "PostgreSQL", "Python", "FastAPI", "SQL", "Docker"]
): Promise<{
  synced: number;
  duplicates_removed: number;
  sources: Record<string, number>;
  provider_status: Record<string, ProviderSyncStatus>;
  jobs: CareerFlowJobMatch[];
}> {
  const collected: CareerFlowJobMatch[] = [];
  const seenHashes = new Set<string>();
  const sources: Record<string, number> = { remotive: 0, arbeitnow: 0, jobicy: 0 };
  const providerStatus: Record<string, ProviderSyncStatus> = {
    remotive: { ok: false, count: 0 },
    arbeitnow: { ok: false, count: 0 },
    jobicy: { ok: false, count: 0 },
  };
  let duplicatesRemoved = 0;
  const nowMs = Date.now();
  const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

  const addJob = (
    provider: string,
    title: string,
    company: string,
    location: string,
    mode: string,
    salary: string,
    sourceUrl: string,
    description: string,
    tags: string[],
    publishedMs: number
  ) => {
    if (!title?.trim() || !company?.trim()) return;
    if (!ENGINEERING_TITLE_RE.test(title)) return;
    if (!sourceUrl?.trim() || !isValidOptionalUrl(sourceUrl.trim())) return;
    const dedupKey = `${normalizeDedupText(title)}::${normalizeDedupText(company)}`;
    const hash = crypto.createHash("sha256").update(dedupKey).digest("hex").slice(0, 16);
    if (seenHashes.has(hash)) {
      duplicatesRemoved += 1;
      return;
    }
    seenHashes.add(hash);

    const jobSkills = extractTechTags(`${title} ${stripHtml(description)}`, tags);
    if (jobSkills.length === 0) return;

    const safePublishedMs =
      Number.isFinite(publishedMs) && publishedMs > 0 ? publishedMs : nowMs;
    const daysOld = Math.max(0, Math.floor((nowMs - safePublishedMs) / (1000 * 60 * 60 * 24)));
    const { matched, missing, hybrid_score } = computeHybridScore(
      jobSkills,
      candidateSkills,
      mode.toLowerCase().includes("remote"),
      daysOld
    );

    const matchType: CareerFlowJobMatch["match_type"] =
      hybrid_score.total >= 84 ? "Direct Fit" : "Adjacent Opportunity";

    collected.push({
      id: `live-${provider}-${hash}`,
      title: title.trim(),
      company: company.trim(),
      location: location || "Remote",
      mode,
      salary_range: salary || "Competitive / Not disclosed",
      match_type: matchType,
      hybrid_score,
      matched_skills: matched,
      missing_skills: missing,
      verification_status: "Retrieved",
      source_provider: provider,
      source_url: sourceUrl.trim(),
      last_verified: nowStamp,
    });
    sources[provider] = (sources[provider] ?? 0) + 1;
    if (providerStatus[provider]) providerStatus[provider].count += 1;
  };

  const [remotiveRes, arbeitnowRes, jobicyRes] = await Promise.allSettled([
    fetch("https://remotive.com/api/remote-jobs?category=software-dev&limit=20", {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: "application/json" },
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    fetch("https://www.arbeitnow.com/api/job-board-api", {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: "application/json" },
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    fetch("https://jobicy.com/api/v2/remote-jobs?count=15&tag=dev", {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: "application/json" },
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
  ]);

  if (remotiveRes.status === "fulfilled" && remotiveRes.value?.jobs) {
    providerStatus.remotive.ok = true;
    for (const j of (remotiveRes.value.jobs as RemotiveJob[]).slice(0, 15)) {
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
  } else if (remotiveRes.status === "rejected") {
    providerStatus.remotive.error =
      remotiveRes.reason instanceof Error ? remotiveRes.reason.message : "Failed";
  }

  if (arbeitnowRes.status === "fulfilled" && arbeitnowRes.value?.data) {
    providerStatus.arbeitnow.ok = true;
    for (const j of (arbeitnowRes.value.data as ArbeitnowJob[]).slice(0, 35)) {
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
  } else if (arbeitnowRes.status === "rejected") {
    providerStatus.arbeitnow.error =
      arbeitnowRes.reason instanceof Error ? arbeitnowRes.reason.message : "Failed";
  }

  if (jobicyRes.status === "fulfilled" && Array.isArray(jobicyRes.value?.jobs)) {
    providerStatus.jobicy.ok = true;
    for (const j of (jobicyRes.value.jobs as JobicyJob[]).slice(0, 15)) {
      const salary =
        j.annualSalaryMin && j.annualSalaryMax
          ? `${j.salaryCurrency || "$"}${j.annualSalaryMin}–${j.annualSalaryMax}`
          : "Not disclosed";
      addJob(
        "jobicy",
        j.jobTitle || "",
        j.companyName || "",
        j.jobGeo || "Remote (Global)",
        "Remote",
        salary,
        j.url || "",
        j.jobDescription || j.jobExcerpt || "",
        j.jobIndustry || [],
        j.pubDate ? Date.parse(j.pubDate) : nowMs
      );
    }
  } else if (jobicyRes.status === "rejected") {
    providerStatus.jobicy.error =
      jobicyRes.reason instanceof Error ? jobicyRes.reason.message : "Failed";
  }

  const topJobs = collected
    .sort((a, b) => b.hybrid_score.total - a.hybrid_score.total)
    .slice(0, 10);

  if (topJobs.length > 0) {
    const db = getDb();
    const upsert = db.prepare(`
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

    for (const job of topJobs) {
      upsert.run(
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

    if (isSupabaseConfigured()) {
      await supabaseUpsert(
        "job_matches",
        topJobs.map(toSupabaseJobMatchRow),
        "id"
      );
    }
  }

  return {
    synced: topJobs.length,
    duplicates_removed: duplicatesRemoved,
    sources,
    provider_status: providerStatus,
    jobs: topJobs,
  };
}
