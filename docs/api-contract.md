# CareerFlow AI — Shared API & Data Contract (Phase 1)

**Version:** `1.0.0`  
**Owner:** Team Lead  
**Scope:** Shared contract across **Frontend** (Next.js App Router), **Backend API & Workers** (FastAPI + Supabase), and **AI Engine** (Gemini + LangGraph + Playwright).

---

## 1. Conventions & Guardrails

- **Base URLs**
  - Local Prototype (Next.js Route Handlers): `/api/*`
  - Production Backend (FastAPI): `/api/v1/*`
- **Auth & RBAC**: Supabase JWT (`Authorization: Bearer <jwt>`), enforcing `candidate`, `recruiter`, and `org_admin` roles via PostgreSQL Row-Level Security (RLS).
- **Non-Negotiable Legal & Fairness Rules**:
  - **Zero emotion, eye-contact, gaze, or vocal-stress fields** anywhere in request/response payloads (EU AI Act Article 5 compliance).
  - **DPDP Act 2023 Consent** (`dpdp_consent_accepted: true`, `ai_disclosure_version`) must be recorded at Step 1 before creating an `application`.
  - **Commit Freeze**: Step 3 submissions lock `commit_sha` from the GitHub API at submission time; grading workers clone strictly at `commit_sha`.
  - **Explicit Abstention**: When evidence is insufficient (e.g., short/muted video, unreachable repo, high variance), the grader sets `abstention_flag: true` and `band: "human_review"` with `evidence_score: null` and `status: "INSUFFICIENT_EVIDENCE"`.

---

## 2. Core Canonical JSON Schemas

### 2.1 Application & Consent (`POST /api/v1/applications`)

**Request:**
```json
{
  "job_id": "uuid",
  "full_name": "Aarav Deshmukh",
  "email": "aarav.deshmukh@example.dev",
  "role_track": "Full-Stack Intern",
  "github_url": "https://github.com/aarav-dev",
  "motivation": "Built an idempotent ledger engine using PostgreSQL advisory locks...",
  "resume_storage_path": "resumes/app-2026-104.pdf",
  "dpdp_consent_accepted": true,
  "ai_disclosure_version": "2026-12-v1"
}
```

**Response (`201 Created`):**
```json
{
  "applicant_id": "APP-2026-104",
  "application_uuid": "uuid",
  "job_id": "uuid",
  "step": 1,
  "status": "applied",
  "extracted_skills": ["TypeScript", "Next.js", "PostgreSQL", "Docker"],
  "deadline_iso": "2026-12-18T23:59:00+05:30"
}
```

---

### 2.2 Rubric Schema (`rubric_json`)

Used in `tasks.rubric_json`, `fairness_audits`, and the Fair Rubric Builder (`0–5` scale per criterion with explicit weights summing to `100`).

```json
{
  "rubric_version": "1.0",
  "scale_min": 0,
  "scale_max": 5,
  "criteria": [
    {
      "id": "rub-1",
      "name": "Transactional Integrity & Idempotency",
      "category": "Must-Have",
      "weight": 35,
      "description": "Atomic rollback handling on partial failures and deterministic idempotency keys.",
      "evidence_target": "Live retry test + transaction block walkthrough",
      "scoring_anchors": {
        "0": "Missing or broken transaction handling",
        "3": "Basic DB transaction present; partial concurrency gaps",
        "5": "Atomic rollback + unique constraint/advisory lock verified under concurrent retries"
      }
    }
  ]
}
```

---

### 2.3 Submission & Commit Freeze (`POST /api/v1/submissions`)

**Request:**
```json
{
  "applicant_id": "APP-2026-104",
  "repo_url": "https://github.com/aarav-dev/idempotent-ledger-ai",
  "live_deploy_url": "https://ledger-ai-demo.vercel.app",
  "video_storage_path": "walkthroughs/app-2026-104/demo.webm",
  "video_duration_sec": 540
}
```

**Backend Actions (Server-Enforced):**
1. Verify `NOW() <= jobs.deadline_iso` (reject with `403 DEADLINE_PASSED` if expired).
2. Resolve default/HEAD branch via GitHub REST API and freeze exact `commit_sha`.
3. Generate signed Supabase Storage access for the AI worker and enqueue `grading_runs` job.
4. Set `video_expires_at = NOW() + INTERVAL '90 days'` for automatic raw video purge.

**Response (`202 Accepted`):**
```json
{
  "submission_id": "uuid",
  "applicant_id": "APP-2026-104",
  "commit_sha": "8f3c2d1a9b4e7012c56789abcdef0123456789ab",
  "submitted_at": "2026-12-10T18:42:00+05:30",
  "video_expires_at": "2027-03-10T18:42:00+05:30",
  "grading_run_id": "uuid",
  "grading_status": "queued"
}
```

---

### 2.4 AI Grading Output, 60s STAR Brief & Timestamps (`grading_runs`)

Produced by the AI Engine CLI (`repo_url + commit_sha + deploy_url + video_url -> JSON`) and persisted to `grading_runs`.

```json
{
  "grading_run_id": "uuid",
  "applicant_id": "APP-2026-104",
  "commit_sha": "8f3c2d1a9b4e7012c56789abcdef0123456789ab",
  "status": "COMPLETED",
  "band": "top_band",
  "abstention_flag": false,
  "abstention_reason": null,
  "evidence_score": 91,
  "calibration": {
    "pass_1_score": 90,
    "pass_2_score": 92,
    "variance": 2,
    "high_variance_flag": false
  },
  "repo_signals": {
    "lint_errors": 0,
    "tests_passed": 18,
    "tests_total": 18,
    "playwright_smoke_ok": true,
    "lighthouse_performance": 96,
    "prompt_injection_detected": false
  },
  "personal_action_signal": {
    "i_count": 28,
    "we_count": 4,
    "ownership_label": "Strong Individual Ownership"
  },
  "risk_signals": {
    "code_similarity_pct": 4.2,
    "pgvector_nearest_repo": "careerflow-ai/ledger-reconcile-starter",
    "speech_screen_consistency": "Consistent",
    "authenticity_notes": "Terminal commands and git diff match spoken walkthrough."
  },
  "star_brief": {
    "situation_task": {
      "weight": 20,
      "summary": "Outlined double-spend risks and scoped an atomic PostgreSQL + FastAPI pipeline.",
      "claims": [
        {
          "id": "c-104-1",
          "text": "Defined failure boundary between webhook and ledger posting.",
          "timestamp_label": "00:24",
          "timestamp_seconds": 24,
          "evidence_source": "video",
          "code_citation": "backend/app/ledger.py:42"
        }
      ]
    },
    "personal_action": {
      "weight": 60,
      "summary": "Authored custom SQLAlchemy unit-of-work wrapper and concurrent lock tests.",
      "i_ratio": 88,
      "we_ratio": 12,
      "claims": []
    },
    "measurable_result": {
      "weight": 20,
      "summary": "18/18 pytest concurrency tests passed with p95 latency < 24ms.",
      "claims": []
    }
  },
  "timestamps": [
    {
      "id": "c-104-1",
      "text": "Failure boundary & architecture overview",
      "timestamp_label": "00:24",
      "timestamp_seconds": 24,
      "evidence_source": "video"
    }
  ],
  "counterfactuals": [
    {
      "id": "cf-104-2",
      "criterion": "SQL Data Modeling & Query Optimization",
      "current_status": "met",
      "action_needed": "Document vacuum/partitioning strategy for >50M rows.",
      "expected_band_gain": "+3 pts Exemplary Distinction",
      "completed": false
    }
  ]
}
```

#### Abstention Case (`status: "INSUFFICIENT_EVIDENCE"`)
```json
{
  "applicant_id": "APP-2026-209",
  "status": "INSUFFICIENT_EVIDENCE",
  "band": "human_review",
  "abstention_flag": true,
  "abstention_reason": "Walkthrough was 1m 48s (below 5m minimum) and audio muted before rollback code.",
  "evidence_score": null
}
```

---

### 2.5 Adaptive Step 4 Interview (`GET /api/v1/interview/{applicant_id}/questions` & `POST .../responses`)

3-turn LangGraph questions generated strictly from the candidate's own frozen `commit_sha` and walkthrough gaps.

```json
{
  "applicant_id": "APP-2026-104",
  "questions": [
    {
      "id": "q-1",
      "turn": 1,
      "timestamp_ref": "04:12",
      "code_citation": "app/transactions.py:88-114",
      "context_gap": "Used 'we handled payment rollbacks' without stepping into catch block.",
      "question": "At 04:12 you mentioned payment rollbacks. Walk through commit_with_outbox() and what happens if the audit insert fails.",
      "recommended_duration_sec": 120
    }
  ]
}
```

**Response Submission:**
```json
{
  "question_id": "q-1",
  "answer_mode": "video",
  "storage_path": "interviews/app-2026-104/q-1.webm",
  "transcript_or_note": "Nested SAVEPOINT ensures both ledger row and outbox row roll back atomically.",
  "duration_sec": 84
}
```

---

### 2.6 Recruiter Decision & Human Override (`PATCH /api/v1/candidates/{applicant_id}/decision`)

```json
{
  "decision": "shortlisted",
  "override_note": "Verified live follow-up audio explanation clearly resolves the Step 3 audio dropout."
}
```
- **Server Validation**: If `decision` overrides the AI `band` (`shortlisted` when `band != "top_band"`, or `rejected` / `more_evidence` when `band == "top_band"`), `override_note` is **required** (minimum 10 characters) and logged to `fairness_audits`.

---

### 2.7 CareerFlow Hybrid Job Matching (`GET /api/v1/matches/{applicant_id}`)

Explainable formula:
`hybrid_score.total = 0.50 * semantic + 0.30 * skill + 0.10 * preference + 0.10 * freshness`

```json
{
  "applicant_id": "APP-2026-104",
  "matches": [
    {
      "id": "job-1",
      "title": "Full-Stack AI Engineer — FinOps Automation",
      "company": "RazorpayX Labs",
      "location": "Bengaluru / Hybrid",
      "mode": "Hybrid",
      "salary_range": "₹24L – ₹34L",
      "match_type": "Direct Fit",
      "hybrid_score": {
        "semantic": 94,
        "skill": 90,
        "preference": 88,
        "freshness": 96,
        "total": 92
      },
      "matched_skills": ["Next.js App Router", "TypeScript", "PostgreSQL Transactions"],
      "missing_skills": ["Kubernetes CronJobs"],
      "verification_status": "Verified Official",
      "source_url": "https://razorpay.com/jobs/",
      "last_verified": "2026-12-11T11:30:00+05:30"
    }
  ]
}
```

---

### 2.8 Fairness & Four-Fifths Audit (`GET /api/v1/fairness/audit`)

```json
{
  "job_id": "uuid",
  "threshold": 0.80,
  "compliant": true,
  "cohorts": [
    {
      "cohort": "Women in Tech",
      "applicants": 64,
      "pass_rate": 34.4,
      "impact_ratio": 0.91,
      "status": "Pass"
    }
  ],
  "excluded_proxies": ["college_prestige", "employment_gaps", "zip_code"]
}
```

---

## 3. Error Envelope

All non-2xx responses use a standard error shape:
```json
{
  "error": "Human-readable error explanation",
  "code": "DEADLINE_PASSED"
}
```
Standard codes: `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`), `DEADLINE_PASSED` (`403`), `NOT_FOUND` (`404`), `OVERRIDE_NOTE_REQUIRED` (`422`), `INTERNAL_ERROR` (`500`).
