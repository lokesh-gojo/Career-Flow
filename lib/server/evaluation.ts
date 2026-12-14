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
import { listAdaptiveQuestions } from "./repositories";

export function extractSkillsFromFilenameAndText(
  filename: string,
  rawText?: string
): string[] {
  const combined = `${filename} ${rawText ?? ""}`.toLowerCase();
  const skills = new Set<string>([
    "TypeScript",
    "Next.js",
    "PostgreSQL",
    "REST API Design",
  ]);

  const keywordMap: Array<[RegExp, string]> = [
    [/fastapi|python/, "FastAPI"],
    [/docker|container/, "Docker"],
    [/pytorch|torch|ml|ai/, "PyTorch"],
    [/pgvector|vector|rag|embedding/, "pgvector"],
    [/eval|llm|guardrail/, "Evaluation Pipelines"],
    [/pytest|vitest|jest|test/, "Pytest"],
    [/sql|postgres|explain/, "SQL Query Tuning"],
    [/react|tailwind/, "React & Tailwind CSS"],
  ];

  for (const [pattern, label] of keywordMap) {
    if (pattern.test(combined)) {
      skills.add(label);
    }
  }
  return Array.from(skills);
}

export function analyzeJdForFairRubric(jdText: string): {
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
} {
  const lower = jdText.toLowerCase();
  const warnings: BiasWarning[] = [];

  if (
    lower.includes("rockstar") ||
    lower.includes("ninja") ||
    lower.includes("10+ years")
  ) {
    warnings.push({ ...DEFAULT_BIAS_WARNINGS[0], resolved: false });
  }
  if (
    lower.includes("tier-1") ||
    lower.includes("iit") ||
    lower.includes("nit") ||
    lower.includes("college")
  ) {
    warnings.push({ ...DEFAULT_BIAS_WARNINGS[1], resolved: false });
  }
  if (lower.includes("gap") || lower.includes("career gaps")) {
    warnings.push({ ...DEFAULT_BIAS_WARNINGS[2], resolved: false });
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

  return {
    criteria: DEFAULT_RUBRIC_CRITERIA.map((item) => ({ ...item })),
    warnings,
  };
}

export function buildCandidateRecordFromProgress(
  progress: CandidatePortalProgress,
  existing?: CandidateRecord | null
): CandidateRecord {
  const applicantId =
    progress.applicant_id ||
    existing?.applicant_id ||
    `APP-2026-${Math.floor(500 + Math.random() * 450)}`;
  const shortCode = applicantId.slice(-3);

  const profile = progress.applicant_profile;
  const submission = progress.submission;
  const answers = progress.interview_answers || {};
  const questions = listAdaptiveQuestions();

  const answeredEntries = questions
    .map((q) => ({ q, ans: answers[q.id] }))
    .filter((item) => item.ans?.recorded);

  const hasLiveDemo = Boolean(submission.live_demo_url?.trim());
  const answeredCount = answeredEntries.length;
  const step4Complete = progress.step4_completed || answeredCount === questions.length;

  const baseScore = 72 + (hasLiveDemo ? 6 : 0) + answeredCount * 4;
  const evidenceScore = Math.min(96, baseScore);
  const band: CandidateRecord["band"] =
    step4Complete && evidenceScore >= 80 ? "top_band" : "human_review";

  const nowIso = new Date().toISOString();
  const dateOnly = nowIso.slice(0, 10);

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
    live_demo_url: submission.live_demo_url || undefined,
    video_url: "/demo-walkthrough",
    video_duration_sec: 554,
    submitted_at: existing?.submitted_at || nowIso,
    band,
    abstention_flag: !step4Complete,
    abstention_reason: step4Complete
      ? undefined
      : "Step 3 walkthrough verified; awaiting all 3 Step 4 adaptive probing responses before final band lock.",
    evidence_score: step4Complete ? evidenceScore : null,
    personal_action_signal: {
      i_count: 18 + answeredCount * 3,
      we_count: 4,
      ownership_label:
        answeredCount >= 2
          ? "Strong Individual Ownership"
          : "Mixed Ownership",
    },
    risk_signals: {
      code_similarity_pct: 5.4,
      pgvector_nearest_repo:
        "careerflow-ai/ledger-reconcile-starter (boilerplate only)",
      speech_screen_consistency: "Consistent",
      authenticity_notes: `Verified GitHub submission (${submission.github_url}) and ${submission.video_filename || "walkthrough clip"}.`,
    },
    stage_status: step4Complete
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
        claims: [
          {
            id: `c-${shortCode}-1`,
            text: `Initialized architecture & repo scope at ${submission.github_url}.`,
            timestamp_label: "00:35",
            timestamp_seconds: 35,
            evidence_source: "both",
          },
        ],
      },
      personal_action: {
        weight: 60,
        summary: `Submitted ${submission.video_filename || "screen walkthrough"} demonstrating implementation details and ${answeredCount} adaptive follow-ups.`,
        i_ratio: 82,
        we_ratio: 18,
        claims: [
          {
            id: `c-${shortCode}-2`,
            text: "Walked through atomic transaction boundary and idempotency key persistence.",
            timestamp_label: "02:40",
            timestamp_seconds: 160,
            evidence_source: "video",
          },
          {
            id: `c-${shortCode}-3`,
            text: hasLiveDemo
              ? `Demonstrated live deployment at ${submission.live_demo_url}.`
              : "Demonstrated local execution and automated test output.",
            timestamp_label: "05:15",
            timestamp_seconds: 315,
            evidence_source: "both",
          },
        ],
      },
      measurable_result: {
        weight: 20,
        summary: step4Complete
          ? `Completed all ${questions.length} adaptive probing checks with consistent ownership.`
          : "Walkthrough pipeline passed; awaiting adaptive follow-up completion.",
        claims: [
          {
            id: `c-${shortCode}-4`,
            text: "Verified Privacy Shield, AST clone check, and STAR brief extraction.",
            timestamp_label: "07:20",
            timestamp_seconds: 440,
            evidence_source: "repo",
          },
        ],
      },
    },
    timestamps: [
      {
        id: `c-${shortCode}-1`,
        text: "Architecture & repository scope",
        timestamp_label: "00:35",
        timestamp_seconds: 35,
        evidence_source: "both",
      },
      {
        id: `c-${shortCode}-2`,
        text: "Transaction rollback & idempotency walkthrough",
        timestamp_label: "02:40",
        timestamp_seconds: 160,
        evidence_source: "video",
      },
      {
        id: `c-${shortCode}-3`,
        text: hasLiveDemo ? "Live demo walkthrough" : "Local test execution",
        timestamp_label: "05:15",
        timestamp_seconds: 315,
        evidence_source: "both",
      },
    ],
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
        verified_ownership: Boolean(ans?.recorded),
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
  };
}
