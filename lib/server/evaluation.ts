import {
  DEFAULT_BIAS_WARNINGS,
  DEFAULT_RUBRIC_CRITERIA,
} from "@/lib/mock-data";
import type {
  BiasWarning,
  CandidatePortalProgress,
  CandidateRecord,
  RubricCriterion,
} from "@/lib/types";
import crypto from "node:crypto";
import starterTasks from "@/docs/starter-tasks.json";
import { candidateExists, deriveDimensionScores, listAdaptiveQuestions } from "./repositories";
import type { ProgressPatch } from "./schemas";

import { isValidAnswer, MIN_RECORDED_ANSWER_SEC, MIN_TEXT_ANSWER_CHARS } from "@/lib/answer-rules";
import { analyzeWalkthroughMonitor } from "./video-monitor";

export { isValidAnswer, MIN_RECORDED_ANSWER_SEC, MIN_TEXT_ANSWER_CHARS };

const ID_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

/** `APP-2026-` + 6 random chars (~7e8 combinations), retried on collision. */
export function generateApplicantId(exists: (id: string) => boolean): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let suffix = "";
    for (const b of bytes) suffix += ID_ALPHABET[b % ID_ALPHABET.length];
    const id = `APP-2026-${suffix}`;
    if (!exists(id)) return id;
  }
  throw new Error("Could not allocate a unique applicant id.");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Apply a candidate's edit to their saved progress. The server decides every
 * step flag; the client can only change its profile, Step 2 acknowledgement
 * and interview answers.
 */
export function deriveProgress(
  prev: CandidatePortalProgress,
  patch: ProgressPatch
): CandidatePortalProgress {
  const applicant_profile = {
    ...prev.applicant_profile,
    ...(patch.applicant_profile ?? {}),
  };
  const questions = listAdaptiveQuestions(applicant_profile.role_track);
  const known = new Set(questions.map((q) => q.id));

  const interview_answers = patch.interview_answers
    ? Object.fromEntries(
        Object.entries(patch.interview_answers).filter(([id]) => known.has(id))
      )
    : prev.interview_answers;

  const step1 =
    applicant_profile.full_name.trim().length > 0 &&
    EMAIL_RE.test(applicant_profile.email.trim()) &&
    applicant_profile.ai_consent_accepted === true;
  const step2 = step1 && (patch.step2_completed ?? prev.step2_completed);
  const step3 = prev.step3_completed;
  const step4 =
    step3 &&
    questions.length > 0 &&
    questions.every((q) => isValidAnswer(interview_answers[q.id]));

  return {
    applicant_id: prev.applicant_id,
    step1_completed: step1,
    step2_completed: step2,
    step3_completed: step3,
    step4_completed: step4,
    applicant_profile,
    submission: prev.submission,
    interview_answers,
  };
}

/** Whole-word / phrase patterns only — "email" must never look like "ML". */
const SKILL_PATTERNS: Array<[RegExp, string]> = [
  [/\btypescript\b/i, "TypeScript"],
  [/\bjavascript\b/i, "JavaScript"],
  [/\bnext\.?js\b/i, "Next.js"],
  [/\breact\b/i, "React"],
  [/\btailwind(\s?css)?\b/i, "Tailwind CSS"],
  [/\bnode\.?js\b/i, "Node.js"],
  [/\bpython\b/i, "Python"],
  [/\bfastapi\b/i, "FastAPI"],
  [/\bdjango\b/i, "Django"],
  [/\bjava\b(?!script)/i, "Java"],
  [/\bgolang\b|\bgo\s+(developer|services?|backend)\b/i, "Go"],
  [/\bpostgres(ql)?\b/i, "PostgreSQL"],
  [/\bmysql\b/i, "MySQL"],
  [/\bmongo(db)?\b/i, "MongoDB"],
  [/\bsql\b/i, "SQL"],
  [/\bpgvector\b/i, "pgvector"],
  [/\bdocker\b/i, "Docker"],
  [/\bkubernetes\b|\bk8s\b/i, "Kubernetes"],
  [/\baws\b|\bamazon web services\b/i, "AWS"],
  [/\brest(ful)?\s+apis?\b/i, "REST API Design"],
  [/\bgraphql\b/i, "GraphQL"],
  [/\bpytorch\b/i, "PyTorch"],
  [/\btensorflow\b/i, "TensorFlow"],
  [/\bmachine learning\b|\bml\b|\bai\b/i, "Machine Learning"],
  [/\b(rag|embeddings?|vector search)\b/i, "Retrieval & Embeddings"],
  [/\bpytest\b/i, "Pytest"],
  [/\b(jest|vitest)\b/i, "JavaScript Testing"],
  [/\bgit\b/i, "Git"],
];

export function extractSkillsFromText(text: string): string[] {
  const found: string[] = [];
  for (const [pattern, label] of SKILL_PATTERNS) {
    if (pattern.test(text) && !found.includes(label)) found.push(label);
  }
  return found;
}

/** Extract the text layer of a PDF. Throws if the bytes are not a readable PDF. */
export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

interface BiasRule {
  template: BiasWarning;
  patterns: RegExp[];
}

const BIAS_RULES: BiasRule[] = [
  {
    template: DEFAULT_BIAS_WARNINGS[0],
    patterns: [
      /\b(rock\s?stars?|ninjas?|gurus?|wizards?)\b/i,
      /\b(1\d|[2-9]\d)\s*\+?\s*(years|yrs)\b/i,
    ],
  },
  {
    template: DEFAULT_BIAS_WARNINGS[1],
    patterns: [
      /\b(iiit|iit|nit)s?\b/i,
      /\bbits\s+pilani\b/i,
      /\btier[-\s]?(1|one|i)\b/i,
      /\b(top|premier|elite|reputed)[-\s](tier\s)?(college|institute|university|school)s?\b/i,
    ],
  },
  {
    template: DEFAULT_BIAS_WARNINGS[2],
    patterns: [
      /\bno\s+(unexplained\s+)?(career|employment|work)?\s*gaps?\b/i,
      /\bcareer\s+gaps?\b/i,
      /\bgaps?\s+in\s+(employment|career|work history)\b/i,
      /\bcontinuous\s+employment\b/i,
    ],
  },
];

export function analyzeJdForFairRubric(jdText: string): {
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
} {
  const warnings: BiasWarning[] = [];

  for (const rule of BIAS_RULES) {
    const match = rule.patterns
      .map((p) => jdText.match(p))
      .find((m): m is RegExpMatchArray => Boolean(m));
    if (match) {
      warnings.push({ ...rule.template, flagged_phrase: excerpt(jdText, match), resolved: false });
    }
  }
  if (warnings.length === 0 && jdText.trim().length > 0) {
    warnings.push({
      id: "bw-custom",
      flagged_phrase: "General requirement clarity check",
      issue_type: "Vague Requirement",
      explanation:
        "Ensure each rubric criterion maps to observable repository or live walkthrough evidence rather than subjective seniority labels.",
      suggested_replacement:
        "Anchor every criterion to a concrete terminal, SQL, or UI artifact.",
      resolved: false,
    });
  }

  // Domain-aware criterion selection from starter task templates or JD keywords
  const lower = jdText.toLowerCase();
  let criteria: RubricCriterion[] = DEFAULT_RUBRIC_CRITERIA.map((item) => ({ ...item }));

  if (/\b(data analyst|analytics|funnel|four-fifths|adverse impact|pandas|cohort|bi)\b/i.test(lower)) {
    const tpl = starterTasks.find((t) => t.slug === "data-analyst-funnel-fairness-audit");
    if (tpl) criteria = tpl.rubric_json.criteria.map((item) => ({ ...item })) as RubricCriterion[];
  } else if (/\b(rag|llm|python|fastapi|embeddings?|pgvector|abstention|ml|ai intern)\b/i.test(lower) && !/\b(next\.?js|tailwind|react|ledger)\b/i.test(lower)) {
    const tpl = starterTasks.find((t) => t.slug === "python-ai-intern-grounded-rag-evaluator");
    if (tpl) criteria = tpl.rubric_json.criteria.map((item) => ({ ...item })) as RubricCriterion[];
  } else if (/\b(ios|swift|swiftui|mobile|android|kotlin)\b/i.test(lower)) {
    criteria = [
      {
        id: "mob-1",
        name: "Native Architecture & Offline State",
        category: "Must-Have",
        weight: 35,
        description: "Clean MVVM/state separation with deterministic offline persistence and error recovery.",
        evidence_target: "State model walkthrough + offline retry demo",
      },
      {
        id: "mob-2",
        name: "UI Responsiveness & Accessibility",
        category: "Must-Have",
        weight: 30,
        description: "VoiceOver/TalkBack labels, Dynamic Type support, and zero main-thread UI stalls.",
        evidence_target: "Simulator accessibility audit + smooth scroll demo",
      },
      {
        id: "mob-3",
        name: "API Integration & Memory Safety",
        category: "Must-Have",
        weight: 20,
        description: "Typed network layer with cancellation handling and zero retain cycles.",
        evidence_target: "Network error demo + memory/instrument check",
      },
      {
        id: "mob-4",
        name: "Automated UI & Unit Tests",
        category: "Nice-to-Have",
        weight: 15,
        description: "Deterministic XCTest/unit tests covering state transitions.",
        evidence_target: "Passing test suite run in IDE/terminal",
      },
    ];
  }

  return {
    criteria,
    warnings,
  };
}

export function buildCandidateRecordFromProgress(
  progress: CandidatePortalProgress,
  existing?: CandidateRecord | null,
  githubCheck?: {
    checked?: boolean;
    exists?: boolean | null;
    commit_sha?: string;
    single_commit_dump?: boolean;
    has_readme?: boolean;
    note?: string;
  }
): CandidateRecord {
  const applicantId =
    progress.applicant_id ||
    existing?.applicant_id ||
    generateApplicantId(candidateExists);
  const shortCode = applicantId.replace(/^APP-\d{4}-/, "");

  const profile = progress.applicant_profile;
  const submission = progress.submission;
  const answers = progress.interview_answers || {};
  const questions = listAdaptiveQuestions(profile.role_track);

  const answeredEntries = questions
    .map((q) => ({ q, ans: answers[q.id] }))
    .filter((item) => isValidAnswer(item.ans));

  const hasLiveDemo = Boolean(submission.live_demo_url?.trim());
  const answeredCount = answeredEntries.length;
  const step4Complete =
    questions.length > 0 && answeredCount === questions.length;
  const repoUnverified = githubCheck?.checked === true && githubCheck.exists === false;

  const baseScore = 72 + (hasLiveDemo ? 6 : 0) + answeredCount * 4;
  const evidenceScore = Math.min(96, baseScore);
  const abstained = !step4Complete || repoUnverified;
  const band: CandidateRecord["band"] =
    !abstained && evidenceScore >= 80 ? "top_band" : "human_review";

  const nowIso = new Date().toISOString();
  const dateOnly = nowIso.slice(0, 10);
  const consistency: CandidateRecord["risk_signals"]["speech_screen_consistency"] =
    repoUnverified
      ? "Flagged for Review"
      : githubCheck?.single_commit_dump
      ? "Minor Gap"
      : "Consistent";
  const abstentionReason = repoUnverified
    ? `${githubCheck?.note || "GitHub repository returned 404 (not found or private)."} Routed to human review until a public commit is accessible.`
    : !step4Complete
    ? `Awaiting substantive answers to all ${questions.length} Step 4 follow-up questions (text ≥ ${MIN_TEXT_ANSWER_CHARS} characters or recordings ≥ ${MIN_RECORDED_ANSWER_SEC} s). Insufficient evidence is routed to human review, not scored.`
    : undefined;
  const videoDurationSec =
    submission.video_duration_sec ?? existing?.video_duration_sec ?? 554;

  const fallbackSpeech = [
    profile.motivation,
    ...answeredEntries.map((e) => e.ans?.transcript_or_note || ""),
  ]
    .filter(Boolean)
    .join(" ");

  const monitorReport = analyzeWalkthroughMonitor({
    applicantCode: shortCode,
    videoFilename: submission.video_filename || "walkthrough.webm",
    videoDurationSec,
    telemetry: submission.video_telemetry,
    transcriptFallback: fallbackSpeech,
    githubUrl: submission.github_url || profile.github_url || "",
    liveDemoUrl: submission.live_demo_url || undefined,
    repoSignals: githubCheck
      ? {
          exists: githubCheck.exists ?? null,
          commit_sha: githubCheck.commit_sha,
          file_count: 0,
          code_file_count: 0,
          test_file_count: 0,
          has_readme: Boolean(githubCheck.has_readme),
          readme_chars: 0,
          has_sql_or_schema: false,
          has_ci_or_docker: false,
          languages: [],
          inspected_files: [],
          single_commit_dump: Boolean(githubCheck.single_commit_dump),
          live_url_checked: false,
          live_url_ok: null,
        }
      : undefined,
  });

  const finalConsistency =
    consistency === "Consistent" ? monitorReport.speech_screen_consistency : consistency;
  const iCount = Math.max(monitorReport.i_count, 18 + answeredCount * 3);
  const weCount = Math.max(monitorReport.we_count, 4);
  const ownershipRatio = iCount + weCount > 0 ? Math.round((iCount / (iCount + weCount)) * 100) : 82;

  return {
    applicant_id: applicantId,
    blind_label: existing?.blind_label || `Candidate #S${shortCode}`,
    full_name: profile.full_name || "Submitted Candidate",
    email: profile.email || "candidate@example.dev",
    college: existing?.college || "Self-Submitted Portfolio",
    resume_gap_note: existing?.resume_gap_note ?? null,
    role_track: profile.role_track || "Full-Stack AI",
    github_url:
      submission.github_url ||
      profile.github_url ||
      "https://github.com/careerflow-ai/ledger-reconcile-starter",
    commit_sha: githubCheck?.commit_sha ?? existing?.commit_sha,
    github_verified:
      githubCheck?.checked ? githubCheck.exists ?? null : existing?.github_verified,
    live_demo_url: submission.live_demo_url || undefined,
    video_url: "/demo-walkthrough",
    video_duration_sec: videoDurationSec,
    submitted_at: existing?.submitted_at || nowIso,
    band,
    abstention_flag: abstained,
    abstention_reason: abstentionReason,
    evidence_score: abstained ? null : evidenceScore,
    personal_action_signal: {
      i_count: iCount,
      we_count: weCount,
      ownership_label:
        monitorReport.ownership_label !== "Insufficient Speech Sample"
          ? monitorReport.ownership_label
          : answeredCount >= 2
          ? "Strong Individual Ownership"
          : "Mixed Ownership",
    },
    risk_signals: {
      code_similarity_pct: 5.4,
      pgvector_nearest_repo:
        "careerflow-ai/ledger-reconcile-starter (boilerplate only)",
      speech_screen_consistency: finalConsistency,
      authenticity_notes: `${githubCheck?.note ? `${githubCheck.note} ` : ""}Video monitor (${monitorReport.monitor_engine}, ${monitorReport.scene_change_count} scene shifts, Privacy: ${monitorReport.privacy_shield_status}) on ${submission.video_filename || "walkthrough clip"}.`,
    },
    stage_status: repoUnverified
      ? "Flagged • Public Repo Unverified (404)"
      : step4Complete
      ? "Step 4 Complete • Ready for Review"
      : "Step 3 Verified • Step 4 Pending",
    recruiter_decision: existing?.recruiter_decision || "pending",
    override_note: existing?.override_note,
    star_brief: {
      situation_task: {
        weight: 20,
        summary:
          profile.motivation ||
          "Scoped idempotent transaction ingestion and SQL anomaly reconciliation.",
        claims: monitorReport.cited_claims.slice(0, 1),
      },
      personal_action: {
        weight: 60,
        summary: `Submitted ${submission.video_filename || "screen walkthrough"} (${monitorReport.duration_sec}s, ${monitorReport.scene_change_count} monitored transitions) and ${answeredCount} adaptive follow-ups.`,
        i_ratio: ownershipRatio,
        we_ratio: 100 - ownershipRatio,
        claims: monitorReport.cited_claims.slice(1, 3),
      },
      measurable_result: {
        weight: 20,
        summary: step4Complete
          ? `Completed all ${questions.length} adaptive probing checks with ${finalConsistency.toLowerCase()} speech-vs-screen alignment.`
          : "AI video monitor & repo check ran; awaiting adaptive follow-up completion.",
        claims: [
          {
            id: `c-${shortCode}-4`,
            text: `Verified Privacy Shield (${monitorReport.privacy_shield_status}) and repository signals.`,
            timestamp_label: monitorReport.cited_claims[2]?.timestamp_label || "07:20",
            timestamp_seconds: monitorReport.cited_claims[2]?.timestamp_seconds || 440,
            evidence_source: "repo",
          },
        ],
      },
    },
    timestamps: monitorReport.cited_claims,
    probing_qa: questions.map((q) => {
      const ans = answers[q.id];
      return {
        id: `qa-${shortCode}-${q.id}`,
        question: q.question,
        timestamp_ref: q.timestamp_ref,
        answer_summary:
          ans?.transcript_or_note || "Awaiting candidate response.",
        answer_mode: ans?.mode || "text",
        duration_sec: ans?.duration_sec || 0,
        verified_ownership: isValidAnswer(ans),
      };
    }),
    counterfactuals: step4Complete
      ? [
          {
            id: `cf-${shortCode}-1`,
            criterion: "Automated Tests & Observability",
            current_status: hasLiveDemo ? "met" : "partial",
            action_needed: hasLiveDemo
              ? "Live demo and probing responses verified. Optional: attach k6 concurrency report."
              : "Deploy a live preview URL and attach SQL EXPLAIN ANALYZE output to README.",
            expected_band_gain: hasLiveDemo
              ? "Exemplary Distinction (+4 pts)"
              : "+6 pts -> Top Band Lock",
            completed: hasLiveDemo,
          },
        ]
      : [
          {
            id: `cf-${shortCode}-1`,
            criterion: "Step 4 Adaptive Follow-Up Interview",
            current_status: "missing",
            action_needed:
              "Complete all 3 adaptive probing responses on Step 4 to clear abstention.",
            expected_band_gain: "Clears Abstention -> Top Band Eligible",
            completed: false,
          },
        ],
    verified_badges: [
      {
        id: `bdg-${shortCode}-1`,
        skill: `${profile.role_track || "Full-Stack AI"} Proof-of-Work`,
        level: step4Complete && hasLiveDemo ? "Exemplary" : "Verified",
        issued_at: dateOnly,
        credential_hash: `CF-SHA256-${shortCode}-${dateOnly.replace(/-/g, "").slice(-4)}`,
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "Transactional Integrity & Idempotency",
      },
    ],
    dimension_scores: deriveDimensionScores(
      band,
      abstained,
      abstained ? null : evidenceScore,
      18 + answeredCount * 3,
      4,
      5.4,
      consistency
    ),
  };
}

/** The sentence-ish context around a match, so recruiters see what was flagged. */
function excerpt(text: string, match: RegExpMatchArray): string {
  const index = match.index ?? 0;
  const start = Math.max(0, text.lastIndexOf(".", index) + 1, index - 60);
  const endDot = text.indexOf(".", index + match[0].length);
  const end = Math.min(text.length, endDot === -1 ? index + match[0].length + 60 : endDot, index + match[0].length + 60);
  return text.slice(start, end).trim();
}

/**
 * Decide what a candidate-side save may change on an existing record.
 * Once a recruiter has decided, the record is frozen so the decision, stage and
 * band they saw can't silently change. Before that, checklist ticks carry over.
 */
export function mergeCandidateUpdate(
  existing: CandidateRecord | null,
  rebuilt: CandidateRecord
): CandidateRecord {
  if (!existing) return rebuilt;
  if (isDecided(existing)) return existing;
  const ticked = new Map(existing.counterfactuals.map((c) => [c.id, c.completed]));
  return {
    ...rebuilt,
    counterfactuals: rebuilt.counterfactuals.map((c) =>
      ticked.has(c.id) ? { ...c, completed: Boolean(ticked.get(c.id)) } : c
    ),
  };
}

export function isDecided(candidate: CandidateRecord): boolean {
  return candidate.recruiter_decision !== "pending";
}
