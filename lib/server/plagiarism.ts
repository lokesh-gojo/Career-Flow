import type { CandidateRecord } from "@/lib/types";

export interface SimilarityMatchResult {
  similarity_pct: number;
  nearest_repo: string;
  flagged: boolean;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "will", "your",
  "into", "using", "http", "https", "github", "com", "main", "repo", "src",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

function buildFrequencyMap(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of tokens) {
    map.set(t, (map.get(t) ?? 0) + 1);
  }
  return map;
}

/**
 * Cosine similarity (0..1) over token frequency vectors.
 */
export function computeTextCosineSimilarity(a: string, b: string): number {
  const tokA = tokenize(a);
  const tokB = tokenize(b);
  if (tokA.length === 0 || tokB.length === 0) return 0;

  const freqA = buildFrequencyMap(tokA);
  const freqB = buildFrequencyMap(tokB);

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const [, v] of freqA) magA += v * v;
  for (const [, v] of freqB) magB += v * v;
  for (const [k, v] of freqA) {
    const bv = freqB.get(k);
    if (bv) dot += v * bv;
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : Math.min(1, dot / denom);
}

/**
 * Deterministic cross-submission similarity check against existing cohort records.
 * Uses inspected repo files + code snippets when available, falling back to repo/URL descriptors.
 */
export function checkCrossSubmissionSimilarity(input: {
  applicantId: string;
  githubUrl: string;
  fingerprintText: string;
  cohort: CandidateRecord[];
}): SimilarityMatchResult {
  const currentUrl = input.githubUrl.trim().toLowerCase().replace(/\/+$/, "");
  const queryText = `${input.githubUrl} ${input.fingerprintText}`.trim();

  let bestScore = 0;
  let bestLabel = "No comparable cohort submission";

  for (const other of input.cohort) {
    if (other.applicant_id === input.applicantId) continue;
    const otherUrl = (other.github_url || "").trim().toLowerCase().replace(/\/+$/, "");
    if (!otherUrl) continue;

    // Exact same GitHub repository submitted by another applicant
    if (currentUrl && otherUrl === currentUrl) {
      return {
        similarity_pct: 99,
        nearest_repo: `${other.blind_label} (exact repo URL match)`,
        flagged: true,
      };
    }

    const otherText = [
      other.github_url,
      other.role_track,
      other.star_brief?.personal_action?.summary || "",
      other.star_brief?.situation_task?.summary || "",
    ].join(" ");

    const score = computeTextCosineSimilarity(queryText, otherText);
    if (score > bestScore) {
      bestScore = score;
      bestLabel = `${other.blind_label} (${other.role_track})`;
    }
  }

  const pct = Math.round(bestScore * 1000) / 10;
  return {
    similarity_pct: pct,
    nearest_repo: pct > 0 ? bestLabel : "Unique submission (no close match)",
    flagged: pct >= 70,
  };
}
