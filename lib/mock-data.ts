import type {
  AdaptiveQuestion,
  BiasWarning,
  CandidatePortalProgress,
  CandidateRecord,
  CareerFlowJobMatch,
  CohortFairnessMetric,
  EmergingSkillCluster,
  ProxyVariableToggle,
  RubricCriterion,
  SkillScarcityPoint,
  TaskBrief,
} from "./types";

export const ROLE_METADATA = {
  roleTitle: "Full-Stack AI Engineer (Cohort 2026)",
  mode: "Hybrid / In-person",
  location: "Pune / Remote",
  track: "Full-Stack AI",
  deadlineIso: "2026-12-18T23:59:00+05:30",
};

export const TASK_BRIEF: TaskBrief = {
  title: "Build an Idempotent AI Expense & Ledger Reconciliation Service",
  track: "Full-Stack AI",
  mode: "Hybrid / In-person",
  location: "Pune / Remote",
  deadline_iso: "2026-12-18T23:59:00+05:30",
  estimated_hours: "4–6 hours",
  starter_repo_url: "https://github.com/careerflow-ai/ledger-reconcile-starter",
  overview:
    "Implement a resilient transaction ingestion API with atomic database rollbacks, an explainable SQL reconciliation query, and a clean Next.js dashboard displaying real-time ledger anomalies.",
  tech_stack: [
    "Next.js App Router",
    "TypeScript",
    "FastAPI / Node API",
    "PostgreSQL",
    "Tailwind CSS",
    "Docker",
  ],
  deliverables: [
    "Public GitHub repository with clean commit history and README architecture notes",
    "Atomic SQL transaction & idempotency key middleware with automated unit/integration tests",
    "5–15 minute screen-recorded walkthrough demonstrating live execution, database state, and code YOU personally wrote",
  ],
  rubric: [
    {
      id: "rub-1",
      name: "Transactional Integrity & Idempotency",
      category: "Must-Have",
      weight: 35,
      description:
        "Demonstrates atomic rollback handling on partial failures and deterministic idempotency keys under concurrent retries.",
      evidence_target: "Live retry test + transaction block walkthrough",
    },
    {
      id: "rub-2",
      name: "SQL Data Modeling & Query Optimization",
      category: "Must-Have",
      weight: 30,
      description:
        "Normalized schema with foreign-key constraints and indexed JOIN queries verified via EXPLAIN ANALYZE.",
      evidence_target: "Schema migration file + EXPLAIN output on screen",
    },
    {
      id: "rub-3",
      name: "Frontend State, Validation & Error UX",
      category: "Must-Have",
      weight: 20,
      description:
        "Accessible UI states (loading, empty, validation errors) with clean TypeScript API contracts.",
      evidence_target: "Interactive UI walkthrough + failure state demo",
    },
    {
      id: "rub-4",
      name: "Automated Tests & Observability",
      category: "Nice-to-Have",
      weight: 15,
      description:
        "Deterministic test coverage for rollback edge cases and structured request logging.",
      evidence_target: "Passing pytest / vitest suite run in terminal",
    },
  ],
};

export const ADAPTIVE_QUESTIONS: AdaptiveQuestion[] = [
  {
    id: "q-1",
    timestamp_ref: "04:12",
    context_gap: "Group pronoun usage ('we handled payment rollbacks') without stepping into the rollback catch block.",
    question:
      "At 04:12 you said 'we handled payment rollbacks.' Walk through the exact transaction rollback code YOU wrote and what happens if the ledger insert succeeds while the audit event fails.",
    recommended_duration_sec: 120,
  },
  {
    id: "q-2",
    timestamp_ref: "06:48",
    context_gap: "Reconciliation table rendered cleanly, but query plan / index usage was skipped.",
    question:
      "At 06:48 you displayed the reconciliation summary table. Which SQL JOIN strategy and index did YOU choose to avoid full-table scans at 1M+ rows, and how would you verify it with EXPLAIN?",
    recommended_duration_sec: 120,
  },
  {
    id: "q-3",
    timestamp_ref: "08:15",
    context_gap: "Idempotency header appeared in Postman/UI, but race condition behavior wasn't tested live.",
    question:
      "At 08:15 you sent an idempotency key on retry. If two identical POST requests hit your endpoint at the exact same millisecond, what database constraint or lock prevents duplicate ledger entries?",
    recommended_duration_sec: 90,
  },
];

export const INITIAL_CANDIDATE_PROGRESS: CandidatePortalProgress = {
  step1_completed: false,
  step2_completed: false,
  step3_completed: false,
  step4_completed: false,
  applicant_profile: {
    full_name: "",
    email: "",
    role_track: "Full-Stack AI",
    github_url: "",
    motivation: "",
    resume_filename: "",
    extracted_skills: [],
    ai_consent_accepted: false,
  },
  submission: {
    github_url: "",
    live_demo_url: "",
    video_filename: "",
    video_preview_url: "",
    pipeline_completed: false,
  },
  interview_answers: {},
};

export const INITIAL_CANDIDATES: CandidateRecord[] = [
  {
    applicant_id: "APP-2026-104",
    blind_label: "Candidate #A104",
    full_name: "Aarav Deshmukh",
    email: "aarav.deshmukh@example.dev",
    college: "COEP Technological University, Pune",
    resume_gap_note: null,
    role_track: "Full-Stack AI",
    github_url: "https://github.com/aarav-dev/idempotent-ledger-ai",
    live_demo_url: "https://ledger-ai-demo.vercel.app",
    video_url: "/demo-walkthrough",
    video_duration_sec: 540,
    submitted_at: "2026-12-10T18:42:00+05:30",
    band: "top_band",
    abstention_flag: false,
    evidence_score: 91,
    personal_action_signal: {
      i_count: 28,
      we_count: 4,
      ownership_label: "Strong Individual Ownership",
    },
    risk_signals: {
      code_similarity_pct: 4.2,
      pgvector_nearest_repo: "careerflow-ai/ledger-reconcile-starter (boilerplate only)",
      speech_screen_consistency: "Consistent",
      authenticity_notes:
        "Terminal commands, git diff hashes, and live SQL EXPLAIN output match spoken walkthrough.",
    },
    stage_status: "Step 4 Complete • Ready for Shortlist",
    recruiter_decision: "pending",
    star_brief: {
      situation_task: {
        weight: 20,
        summary:
          "Outlined double-spend and partial-failure risks in multi-step ledger reconciliation and scoped an atomic PostgreSQL + FastAPI pipeline.",
        claims: [
          {
            id: "c-104-1",
            text: "Defined failure boundary between payment gateway webhook and internal ledger posting.",
            timestamp_label: "00:24",
            timestamp_seconds: 24,
            evidence_source: "video",
          },
          {
            id: "c-104-2",
            text: "Showed normalized ER schema with unique idempotency constraint on (tenant_id, idempotency_key).",
            timestamp_label: "01:08",
            timestamp_seconds: 68,
            evidence_source: "both",
          },
        ],
      },
      personal_action: {
        weight: 60,
        summary:
          "Authored custom SQLAlchemy unit-of-work transaction wrapper, concurrent lock test suite, and accessible Next.js reconciliation explorer.",
        i_ratio: 88,
        we_ratio: 12,
        claims: [
          {
            id: "c-104-3",
            text: "Wrote SERIALIZABLE + ON CONFLICT DO NOTHING idempotency guard and demonstrated concurrent retry safety.",
            timestamp_label: "02:14",
            timestamp_seconds: 134,
            evidence_source: "both",
          },
          {
            id: "c-104-4",
            text: "Executed EXPLAIN ANALYZE on composite index (account_id, created_at DESC) reducing scan cost from 42ms to 1.8ms.",
            timestamp_label: "03:45",
            timestamp_seconds: 225,
            evidence_source: "video",
          },
          {
            id: "c-104-5",
            text: "Built React optimistic rollback banner and error boundary for failed API batches.",
            timestamp_label: "05:12",
            timestamp_seconds: 312,
            evidence_source: "repo",
          },
        ],
      },
      measurable_result: {
        weight: 20,
        summary:
          "Achieved 100% pass rate across 18 pytest concurrency & rollback tests with p95 reconciliation latency under 24ms.",
        claims: [
          {
            id: "c-104-6",
            text: "Ran pytest -v live showing 18/18 passing tests including simulated mid-transaction network drop.",
            timestamp_label: "06:40",
            timestamp_seconds: 400,
            evidence_source: "video",
          },
          {
            id: "c-104-7",
            text: "Demonstrated zero duplicate rows after 50 parallel curl retries via k6 load script.",
            timestamp_label: "07:55",
            timestamp_seconds: 475,
            evidence_source: "both",
          },
        ],
      },
    },
    timestamps: [
      {
        id: "c-104-1",
        text: "Failure boundary & architecture overview",
        timestamp_label: "00:24",
        timestamp_seconds: 24,
        evidence_source: "video",
      },
      {
        id: "c-104-3",
        text: "Idempotency guard & transaction block",
        timestamp_label: "02:14",
        timestamp_seconds: 134,
        evidence_source: "both",
      },
      {
        id: "c-104-4",
        text: "SQL EXPLAIN ANALYZE index benchmark",
        timestamp_label: "03:45",
        timestamp_seconds: 225,
        evidence_source: "video",
      },
      {
        id: "c-104-6",
        text: "Live pytest rollback suite execution",
        timestamp_label: "06:40",
        timestamp_seconds: 400,
        evidence_source: "video",
      },
    ],
    probing_qa: [
      {
        id: "qa-104-1",
        question:
          "Walk through the exact transaction rollback code YOU wrote when the audit event insert fails.",
        timestamp_ref: "02:14",
        answer_summary:
          "Explained nested SAVEPOINT vs outer transaction boundary in commit_with_outbox(), confirming both ledger entry and outbox row roll back atomically.",
        answer_mode: "video",
        duration_sec: 84,
        verified_ownership: true,
      },
      {
        id: "qa-104-2",
        question:
          "Which SQL JOIN strategy and index did you choose for 1M+ rows?",
        timestamp_ref: "03:45",
        answer_summary:
          "Detailing partial covering index on unreconciled entries and Hash Join fallback verification via EXPLAIN (ANALYZE, BUFFERS).",
        answer_mode: "video",
        duration_sec: 76,
        verified_ownership: true,
      },
      {
        id: "qa-104-3",
        question:
          "What prevents duplicate rows when two identical POST requests arrive in the same millisecond?",
        timestamp_ref: "07:55",
        answer_summary:
          "Cited PostgreSQL unique index violation handling + advisory lock fallback returning the cached 200 payload.",
        answer_mode: "audio",
        duration_sec: 61,
        verified_ownership: true,
      },
    ],
    counterfactuals: [
      {
        id: "cf-104-1",
        criterion: "Transactional Integrity & Idempotency",
        current_status: "met",
        action_needed:
          "Strong evidence verified. Optional: add dead-letter retry metrics to Prometheus endpoint.",
        expected_band_gain: "Already Top Band (91/100)",
        completed: true,
      },
      {
        id: "cf-104-2",
        criterion: "SQL Data Modeling & Query Optimization",
        current_status: "met",
        action_needed:
          "EXPLAIN ANALYZE output verified at [03:45]. Optional: document vacuum/partitioning strategy for >50M rows.",
        expected_band_gain: "+3 pts Exemplary Distinction",
        completed: false,
      },
    ],
    verified_badges: [
      {
        id: "bdg-104-1",
        skill: "Transactional SQL & Idempotency",
        level: "Exemplary",
        issued_at: "2026-12-10",
        credential_hash: "CF-SHA256-9F4A-22E1",
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "Transactional Integrity & Idempotency",
      },
      {
        id: "bdg-104-2",
        skill: "PostgreSQL Query Optimization (EXPLAIN)",
        level: "Verified",
        issued_at: "2026-12-10",
        credential_hash: "CF-SHA256-7B1C-88D4",
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "SQL Data Modeling & Query Optimization",
      },
      {
        id: "bdg-104-3",
        skill: "Next.js & TypeScript Production UI",
        level: "Verified",
        issued_at: "2026-12-10",
        credential_hash: "CF-SHA256-4D09-11A8",
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "Frontend State, Validation & Error UX",
      },
    ],
  },
  {
    applicant_id: "APP-2026-209",
    blind_label: "Candidate #B209",
    full_name: "Meera Iyer",
    email: "meera.iyer@example.dev",
    college: "Tier-2 State Engineering College, Nagpur",
    resume_gap_note: "14-month caregiving break (2024–2025)",
    role_track: "Full-Stack AI",
    github_url: "https://github.com/meera-iyer/careerflow-ledger-api",
    live_demo_url: "",
    video_url: "/demo-walkthrough",
    video_duration_sec: 108,
    submitted_at: "2026-12-11T09:15:00+05:30",
    band: "human_review",
    abstention_flag: true,
    abstention_reason:
      "Video walkthrough was 1m 48s (below 5m minimum) and audio cut out before showing database rollback code. System abstained rather than inventing a low score.",
    evidence_score: null,
    personal_action_signal: {
      i_count: 5,
      we_count: 2,
      ownership_label: "Insufficient Speech Sample",
    },
    risk_signals: {
      code_similarity_pct: 6.8,
      pgvector_nearest_repo: "No significant external clone detected",
      speech_screen_consistency: "Minor Gap",
      authenticity_notes:
        "GitHub repo contains original commit history, but microphone muted from 01:02–01:48 leaving code ownership unverified.",
    },
    stage_status: "Abstained • Needs Human Review",
    recruiter_decision: "pending",
    star_brief: {
      situation_task: {
        weight: 20,
        summary:
          "Briefly introduced the API folder structure and PostgreSQL connection setup before audio dropped.",
        claims: [
          {
            id: "c-209-1",
            text: "Showed README architecture diagram and local Docker Postgres container startup.",
            timestamp_label: "00:32",
            timestamp_seconds: 32,
            evidence_source: "video",
          },
        ],
      },
      personal_action: {
        weight: 60,
        summary:
          "Repository shows original Alembic migration and FastAPI endpoints, but live walkthrough lacked verbal explanation of rollback logic.",
        i_ratio: 71,
        we_ratio: 29,
        claims: [
          {
            id: "c-209-2",
            text: "Scrolled through transactions.py idempotency decorator while audio was muted.",
            timestamp_label: "01:12",
            timestamp_seconds: 72,
            evidence_source: "both",
          },
        ],
      },
      measurable_result: {
        weight: 20,
        summary:
          "Insufficient video evidence of test execution or SQL query plan performance; candidate requested follow-up slot.",
        claims: [
          {
            id: "c-209-3",
            text: "Displayed static screenshot of 11 passing tests in README.",
            timestamp_label: "01:40",
            timestamp_seconds: 100,
            evidence_source: "repo",
          },
        ],
      },
    },
    timestamps: [
      {
        id: "c-209-1",
        text: "Docker Compose & README overview",
        timestamp_label: "00:32",
        timestamp_seconds: 32,
        evidence_source: "video",
      },
      {
        id: "c-209-2",
        text: "transactions.py walkthrough (muted audio)",
        timestamp_label: "01:12",
        timestamp_seconds: 72,
        evidence_source: "both",
      },
      {
        id: "c-209-3",
        text: "Static test screenshot",
        timestamp_label: "01:40",
        timestamp_seconds: 100,
        evidence_source: "repo",
      },
    ],
    probing_qa: [
      {
        id: "qa-209-1",
        question:
          "Your walkthrough audio cut out around 01:02. Explain the exact rollback logic inside transactions.py.",
        timestamp_ref: "01:12",
        answer_summary:
          "Submitted a clear text & 45s follow-up audio note explaining async with db.begin() context rollback on IntegrityError.",
        answer_mode: "text",
        duration_sec: 45,
        verified_ownership: true,
      },
      {
        id: "qa-209-2",
        question:
          "Show or describe the SQL index you created for reconciliation lookups.",
        timestamp_ref: "01:40",
        answer_summary:
          "Described B-tree index on (status, created_at) and noted EXPLAIN screenshot is pending upload.",
        answer_mode: "text",
        duration_sec: 35,
        verified_ownership: false,
      },
      {
        id: "qa-209-3",
        question:
          "How does your endpoint handle concurrent identical idempotency keys?",
        timestamp_ref: "01:12",
        answer_summary:
          "Pending 2-minute live screen clip showing concurrent pytest execution.",
        answer_mode: "text",
        duration_sec: 30,
        verified_ownership: false,
      },
    ],
    counterfactuals: [
      {
        id: "cf-209-1",
        criterion: "Walkthrough Audio & Duration Evidence",
        current_status: "missing",
        action_needed:
          "Upload a 3–5 min unmuted clip executing pytest rollback tests live in terminal.",
        expected_band_gain: "Clears Abstention -> Projected Band: 78–84 (Shortlist)",
        completed: false,
      },
      {
        id: "cf-209-2",
        criterion: "SQL Data Modeling & Query Optimization",
        current_status: "partial",
        action_needed:
          "Run EXPLAIN ANALYZE on your JOIN reconciliation query and include output in README.",
        expected_band_gain: "+12 pts in Data Modeling",
        completed: false,
      },
    ],
    verified_badges: [
      {
        id: "bdg-209-1",
        skill: "FastAPI Schema & Migrations",
        level: "Verified",
        issued_at: "2026-12-11",
        credential_hash: "CF-SHA256-3E81-55C2",
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "API Contract & Schema Design",
      },
    ],
  },
  {
    applicant_id: "APP-2026-317",
    blind_label: "Candidate #C317",
    full_name: "Rohan Kulkarni",
    email: "rohan.k@example.dev",
    college: "Private Engineering Institute, Bengaluru",
    resume_gap_note: null,
    role_track: "Full-Stack AI",
    github_url: "https://github.com/rohan-k-builds/ledger-task-submission",
    live_demo_url: "https://rohan-ledger-ui.netlify.app",
    video_url: "/demo-walkthrough",
    video_duration_sec: 390,
    submitted_at: "2026-12-09T22:10:00+05:30",
    band: "below_cutoff",
    abstention_flag: false,
    evidence_score: 54,
    personal_action_signal: {
      i_count: 6,
      we_count: 19,
      ownership_label: "Mixed Ownership",
    },
    risk_signals: {
      code_similarity_pct: 41.5,
      pgvector_nearest_repo: "public-templates/fastapi-stripe-clone (41.5% AST overlap)",
      speech_screen_consistency: "Flagged for Review",
      authenticity_notes:
        "Spoken explanation referenced Redis locks, while repository uses in-memory Python dict without database transaction isolation.",
    },
    stage_status: "Below Cutoff • Counterfactual Coaching Active",
    recruiter_decision: "pending",
    star_brief: {
      situation_task: {
        weight: 20,
        summary:
          "Presented UI layout and basic CRUD endpoints for expense creation, though error boundaries were omitted.",
        claims: [
          {
            id: "c-317-1",
            text: "Demoed expense form submission and Tailwind list view in browser.",
            timestamp_label: "00:50",
            timestamp_seconds: 50,
            evidence_source: "video",
          },
        ],
      },
      personal_action: {
        weight: 60,
        summary:
          "Mostly used 'we' pronouns while reading template files; lacked SQL JOIN optimization and atomic rollback handling.",
        i_ratio: 24,
        we_ratio: 76,
        claims: [
          {
            id: "c-317-2",
            text: "Walked through pre-existing starter auth boilerplate without showing custom changes.",
            timestamp_label: "02:30",
            timestamp_seconds: 150,
            evidence_source: "repo",
          },
          {
            id: "c-317-3",
            text: "Mentioned Redis distributed locks verbally, but codebase stores keys in local memory dictionary.",
            timestamp_label: "04:18",
            timestamp_seconds: 258,
            evidence_source: "both",
          },
        ],
      },
      measurable_result: {
        weight: 20,
        summary:
          "2 basic smoke tests passed; rollback edge-case tests and EXPLAIN ANALYZE metrics were missing.",
        claims: [
          {
            id: "c-317-4",
            text: "Ran happy-path POST demo returning 201 Created.",
            timestamp_label: "05:45",
            timestamp_seconds: 345,
            evidence_source: "video",
          },
        ],
      },
    },
    timestamps: [
      {
        id: "c-317-1",
        text: "Frontend expense form demo",
        timestamp_label: "00:50",
        timestamp_seconds: 50,
        evidence_source: "video",
      },
      {
        id: "c-317-2",
        text: "Starter boilerplate walkthrough",
        timestamp_label: "02:30",
        timestamp_seconds: 150,
        evidence_source: "repo",
      },
      {
        id: "c-317-3",
        text: "Mismatch: spoke Redis vs in-memory dict",
        timestamp_label: "04:18",
        timestamp_seconds: 258,
        evidence_source: "both",
      },
    ],
    probing_qa: [
      {
        id: "qa-317-1",
        question:
          "At 04:18 you mentioned Redis locks, but your repository uses an in-memory dict. Clarify what happens across 2 worker processes.",
        timestamp_ref: "04:18",
        answer_summary:
          "Acknowledged local dict only works for single-process dev and outlined plan to migrate to PostgreSQL unique constraint.",
        answer_mode: "text",
        duration_sec: 55,
        verified_ownership: false,
      },
      {
        id: "qa-317-2",
        question:
          "Show how your SQL query avoids N+1 lookups during ledger reconciliation.",
        timestamp_ref: "02:30",
        answer_summary:
          "Used sequential Python loop over rows; no SQL JOIN or EXPLAIN query provided yet.",
        answer_mode: "audio",
        duration_sec: 48,
        verified_ownership: false,
      },
      {
        id: "qa-317-3",
        question: "Walk through a simulated DB rollback test you wrote.",
        timestamp_ref: "05:45",
        answer_summary:
          "No rollback test written yet; committed to adding pytest rollback fixture.",
        answer_mode: "text",
        duration_sec: 32,
        verified_ownership: false,
      },
    ],
    counterfactuals: [
      {
        id: "cf-317-1",
        criterion: "SQL Data Modeling & Query Optimization",
        current_status: "missing",
        action_needed:
          "Add a SQL JOIN with EXPLAIN query analysis to strengthen Data Modeling evidence.",
        expected_band_gain: "+18 pts -> Moves into Human Review / Shortlist range",
        completed: false,
      },
      {
        id: "cf-317-2",
        criterion: "Transactional Integrity & Idempotency",
        current_status: "missing",
        action_needed:
          "Replace the in-memory idempotency dict with a PostgreSQL UNIQUE constraint inside an atomic transaction block.",
        expected_band_gain: "+16 pts -> Eliminates Speech-vs-Screen consistency flag",
        completed: false,
      },
      {
        id: "cf-317-3",
        criterion: "Automated Tests & Observability",
        current_status: "partial",
        action_needed:
          "Write 3 pytest integration tests forcing mid-transaction failures and asserting zero orphan rows.",
        expected_band_gain: "+8 pts -> Meets Must-Have test threshold",
        completed: false,
      },
    ],
    verified_badges: [
      {
        id: "bdg-317-1",
        skill: "Tailwind & Form UI Prototyping",
        level: "Verified",
        issued_at: "2026-12-09",
        credential_hash: "CF-SHA256-1A77-90F3",
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "Frontend State, Validation & Error UX",
      },
    ],
  },
  {
    applicant_id: "APP-2026-402",
    blind_label: "Candidate #D402",
    full_name: "Ananya Verma",
    email: "ananya.verma@example.dev",
    college: "IIIT Hyderabad",
    resume_gap_note: null,
    role_track: "Full-Stack AI",
    github_url: "https://github.com/ananya-v/ai-ledger-engine",
    live_demo_url: "https://ananya-ledger.fly.dev",
    video_url: "/demo-walkthrough",
    video_duration_sec: 485,
    submitted_at: "2026-12-10T14:20:00+05:30",
    band: "top_band",
    abstention_flag: false,
    evidence_score: 88,
    personal_action_signal: {
      i_count: 22,
      we_count: 6,
      ownership_label: "Strong Individual Ownership",
    },
    risk_signals: {
      code_similarity_pct: 5.9,
      pgvector_nearest_repo: "careerflow-ai/ledger-reconcile-starter (boilerplate only)",
      speech_screen_consistency: "Consistent",
      authenticity_notes:
        "Live IDE edits and test run align with candidate narration throughout.",
    },
    stage_status: "Shortlisted • Interview Confirmed",
    recruiter_decision: "shortlisted",
    star_brief: {
      situation_task: {
        weight: 20,
        summary:
          "Framed reconciliation drift between async AI invoice extraction and settled ledger rows.",
        claims: [
          {
            id: "c-402-1",
            text: "Mapped out confidence-threshold routing for extracted invoice line items.",
            timestamp_label: "00:40",
            timestamp_seconds: 40,
            evidence_source: "video",
          },
        ],
      },
      personal_action: {
        weight: 60,
        summary:
          "Implemented PostgreSQL CTE reconciliation query, Zod-validated Next.js drawer UI, and deterministic retry queue.",
        i_ratio: 79,
        we_ratio: 21,
        claims: [
          {
            id: "c-402-2",
            text: "Wrote CTE + LEFT JOIN anomaly detector and ran EXPLAIN ANALYZE live.",
            timestamp_label: "02:50",
            timestamp_seconds: 170,
            evidence_source: "both",
          },
        ],
      },
      measurable_result: {
        weight: 20,
        summary:
          "Verified 14/14 integration tests and reduced duplicate webhook ingestion to 0%.",
        claims: [
          {
            id: "c-402-3",
            text: "Showed passing Vitest + Pytest CI workflow run.",
            timestamp_label: "06:10",
            timestamp_seconds: 370,
            evidence_source: "video",
          },
        ],
      },
    },
    timestamps: [
      {
        id: "c-402-1",
        text: "Architecture & confidence routing",
        timestamp_label: "00:40",
        timestamp_seconds: 40,
        evidence_source: "video",
      },
      {
        id: "c-402-2",
        text: "SQL CTE + EXPLAIN ANALYZE",
        timestamp_label: "02:50",
        timestamp_seconds: 170,
        evidence_source: "both",
      },
    ],
    probing_qa: [
      {
        id: "qa-402-1",
        question: "Explain how your CTE handles ties on timestamps.",
        timestamp_ref: "02:50",
        answer_summary: "Used deterministic (created_at, id) tie-breaker keyset.",
        answer_mode: "video",
        duration_sec: 68,
        verified_ownership: true,
      },
    ],
    counterfactuals: [],
    verified_badges: [
      {
        id: "bdg-402-1",
        skill: "SQL CTE & Reconciliation Analytics",
        level: "Exemplary",
        issued_at: "2026-12-10",
        credential_hash: "CF-SHA256-8C22-41B0",
        issuer: "CareerFlow AI Proof-of-Work Council",
        rubric_criterion: "SQL Data Modeling & Query Optimization",
      },
    ],
  },
];

export const CAREERFLOW_JOB_MATCHES: CareerFlowJobMatch[] = [
  {
    id: "job-1",
    title: "Full-Stack AI Engineer — FinOps Automation",
    company: "RazorpayX Labs",
    location: "Bengaluru / Hybrid",
    mode: "Hybrid",
    salary_range: "₹24L – ₹34L",
    match_type: "Direct Fit",
    hybrid_score: {
      semantic: 94,
      skill: 90,
      preference: 88,
      freshness: 96,
      total: 92,
    },
    matched_skills: [
      "Next.js App Router",
      "TypeScript",
      "PostgreSQL Transactions",
      "FastAPI",
      "Idempotency Design",
    ],
    missing_skills: ["Kubernetes CronJobs"],
    verification_status: "Verified Official",
    source_url: "https://razorpay.com/jobs/",
    last_verified: "2026-12-11 11:30 IST",
  },
  {
    id: "job-2",
    title: "AI Platform Backend & UI Engineer (Adjacent Match)",
    company: "Vizuara AI Systems",
    location: "Pune / Hybrid",
    mode: "Hybrid / In-person",
    salary_range: "₹18L – ₹28L",
    match_type: "Adjacent Opportunity",
    hybrid_score: {
      semantic: 91,
      skill: 84,
      preference: 95,
      freshness: 92,
      total: 89,
    },
    matched_skills: [
      "FastAPI",
      "React / Next.js",
      "SQL Query Optimization",
      "Pytest",
    ],
    missing_skills: ["pgvector HNSW Tuning", "LangGraph"],
    verification_status: "Verified Official",
    source_url: "https://vizuara.ai/careers",
    last_verified: "2026-12-11 10:15 IST",
  },
  {
    id: "job-3",
    title: "Founding Product Engineer — Ledger & Risk Systems",
    company: "Sarvam FinStack",
    location: "Remote (India)",
    mode: "Remote",
    salary_range: "₹20L – ₹30L",
    match_type: "Adjacent Opportunity",
    hybrid_score: {
      semantic: 86,
      skill: 82,
      preference: 80,
      freshness: 88,
      total: 84,
    },
    matched_skills: [
      "TypeScript",
      "PostgreSQL EXPLAIN",
      "Automated Rollback Tests",
    ],
    missing_skills: ["Temporal.io Workflows", "OpenTelemetry"],
    verification_status: "Retrieved",
    source_url: "https://wellfound.com/jobs",
    last_verified: "2026-12-10 19:40 IST",
  },
  {
    id: "job-4",
    title: "Applied AI Systems Engineer — Evaluation Tooling",
    company: "Krutrim Cloud",
    location: "Bengaluru / Remote",
    mode: "Hybrid",
    salary_range: "₹22L – ₹32L",
    match_type: "Direct Fit",
    hybrid_score: {
      semantic: 85,
      skill: 78,
      preference: 82,
      freshness: 84,
      total: 82,
    },
    matched_skills: ["Next.js", "FastAPI", "Structured Evaluation APIs"],
    missing_skills: ["vLLM Serving", "Prometheus Alerting"],
    verification_status: "Verified Official",
    source_url: "https://olakrutrim.com/careers",
    last_verified: "2026-12-11 08:50 IST",
  },
];

export const DEFAULT_RUBRIC_CRITERIA: RubricCriterion[] = TASK_BRIEF.rubric;

export const DEFAULT_BIAS_WARNINGS: BiasWarning[] = [
  {
    id: "bw-1",
    flagged_phrase: "10+ years rockstar full-stack ninja",
    issue_type: "Vague Requirement",
    explanation:
      "Inflated tenure + gendered 'rockstar/ninja' framing correlates with high drop-off among qualified underrepresented applicants and measures tenure rather than task competence.",
    suggested_replacement:
      "Demonstrates production ownership of relational transactions and accessible React UIs through verifiable work.",
    resolved: false,
  },
  {
    id: "bw-2",
    flagged_phrase: "Tier-1 college (IIT/NIT/BITS) preferred",
    issue_type: "Proxy Variable",
    explanation:
      "University prestige acts as a socioeconomic proxy variable and introduces adverse impact without predicting coding task performance.",
    suggested_replacement:
      "Remove institution filter entirely; evaluate via blind proof-of-work rubric.",
    resolved: false,
  },
  {
    id: "bw-3",
    flagged_phrase: "No unexplained career gaps > 6 months",
    issue_type: "Exclusionary Language",
    explanation:
      "Penalizing resume gaps disproportionately excludes caregivers and medical-leave returners with zero correlation to current technical ability.",
    suggested_replacement:
      "Evaluate current practical submission and walkthrough ownership regardless of career timeline.",
    resolved: false,
  },
];

export const COHORT_FAIRNESS_METRICS_COMPLIANT: CohortFairnessMetric[] = [
  { cohort: "Reference Group", applicants: 142, pass_rate: 38.0, impact_ratio: 1.0, status: "Pass" },
  { cohort: "Women in Tech", applicants: 64, pass_rate: 34.4, impact_ratio: 0.91, status: "Pass" },
  { cohort: "Tier-2/3 Colleges", applicants: 98, pass_rate: 32.7, impact_ratio: 0.86, status: "Pass" },
  { cohort: "Career Returners", applicants: 29, pass_rate: 31.0, impact_ratio: 0.82, status: "Pass" },
];

export const COHORT_FAIRNESS_METRICS_DRIFTING: CohortFairnessMetric[] = [
  { cohort: "Reference Group", applicants: 142, pass_rate: 42.0, impact_ratio: 1.0, status: "Pass" },
  { cohort: "Women in Tech", applicants: 64, pass_rate: 35.2, impact_ratio: 0.84, status: "Pass" },
  { cohort: "Tier-2/3 Colleges", applicants: 98, pass_rate: 28.6, impact_ratio: 0.68, status: "Violation" },
  { cohort: "Career Returners", applicants: 29, pass_rate: 24.1, impact_ratio: 0.57, status: "Violation" },
];

export const INITIAL_PROXY_VARIABLES: ProxyVariableToggle[] = [
  {
    id: "px-1",
    label: "College / University Prestige",
    description: "Masks institution name & tier classification from scoring and recruiter views.",
    detected_in: "Applicant Profile & Resume Parser",
    excluded: true,
  },
  {
    id: "px-2",
    label: "Employment & Education Gaps",
    description: "Prevents timeline gaps from lowering rubric eligibility or ranking.",
    detected_in: "Resume Timeline Metadata",
    excluded: true,
  },
  {
    id: "px-3",
    label: "Zip Code / Pin Code Geography",
    description: "Strips city/pin-code signals from skill evaluation (kept only for hybrid logistics).",
    detected_in: "Candidate Location Field",
    excluded: true,
  },
  {
    id: "px-4",
    label: "GitHub Account Age / Star Count",
    description: "Disables vanity star/follower counts so only task repository evidence is evaluated.",
    detected_in: "GitHub Profile Metadata",
    excluded: false,
  },
];

export const SKILL_SCARCITY_DATA: SkillScarcityPoint[] = [
  { skill: "PostgreSQL Rollbacks", demand_index: 92, supply_index: 38, scarcity_ratio: 2.42 },
  { skill: "Idempotent APIs", demand_index: 89, supply_index: 34, scarcity_ratio: 2.62 },
  { skill: "pgvector Hybrid Search", demand_index: 86, supply_index: 24, scarcity_ratio: 3.58 },
  { skill: "SQL EXPLAIN Tuning", demand_index: 84, supply_index: 31, scarcity_ratio: 2.71 },
  { skill: "Accessible React UX", demand_index: 79, supply_index: 61, scarcity_ratio: 1.30 },
  { skill: "Eval & Guardrails", demand_index: 94, supply_index: 27, scarcity_ratio: 3.48 },
];

export const INITIAL_EMERGING_SKILLS: EmergingSkillCluster[] = [
  {
    id: "es-1",
    skill_name: "pgvector Hybrid HNSW + BM25 Ranking",
    cluster_source: "Detected across 19 Top-Band Step 3 repos",
    candidate_mentions: 19,
    confidence: 94,
    status: "pending",
  },
  {
    id: "es-2",
    skill_name: "Transactional Outbox Pattern",
    cluster_source: "Clustered from walkthrough transcripts & FastAPI repos",
    candidate_mentions: 14,
    confidence: 89,
    status: "pending",
  },
  {
    id: "es-3",
    skill_name: "Structured LLM Abstention Guardrails",
    cluster_source: "Clustered from Step 4 probing responses",
    candidate_mentions: 11,
    confidence: 86,
    status: "pending",
  },
];

export const SAMPLE_MESSY_JD = `We are hiring a 10+ years rockstar full-stack ninja to build our AI finance platform!
Must be from a Tier-1 college (IIT/NIT/BITS) preferred, with no unexplained career gaps > 6 months.
Responsibilities:
- Build reliable REST APIs and PostgreSQL schemas with atomic payment rollbacks and idempotency keys
- Optimize slow SQL JOIN queries using EXPLAIN ANALYZE
- Build responsive TypeScript + Next.js interfaces with proper error and loading states
- Write automated integration tests for failure scenarios`;
