# CareerFlow AI — Complete Workflow & Pipeline

## 1. End-to-End Architecture

```mermaid
flowchart TD
    Home["/ — 3D Proof-of-Work Stack"] --> S1["/apply — Intake & Consent"]
    S1 --> S2["/task — Task, ESCO & Fair Rubric"]
    S2 --> S3["/submit — Repo & Video Monitor"]
    S3 --> S4["/interview — Adaptive Probing"]
    S4 --> Hub["/candidate/dashboard — Growth Hub"]
    Hub --> LMS["/lms — Acadex LMS & JS Sandbox"]
    Rec["/recruiter/* — Protected Console"] --> AIOps["/recruiter/ai-ops — AI Control Plane"]
```

## 2. AI Verification Pipeline (`POST /api/submissions/verify`)

1. Validates candidate session + Step 1 & Step 2 prerequisites.
2. Fetches GitHub repo metadata, `commit_sha`, file tree, and live deployment status.
3. Sanitizes untrusted code/README snippets against prompt-injection strings.
4. Runs `checkCrossSubmissionSimilarity()` against stored cohort submissions.
5. Grades 0–5 rubric criteria and builds the 60s STAR brief via Gemini (`gemini-3.5-flash-lite` → `gemini-3-flash-preview`), with deterministic fallback (`deterministic-repo-grader-v1`).
6. Applies abstention gates (404 repo, thin code, incomplete Step 4).
7. Persists `candidates`, `portal_progress`, `grading_runs`, and `audit_logs` to SQLite and Supabase.

## 3. Recruiter & AI Operations Endpoints

- `GET /api/candidates` — supports `?band=`, `?q=`, and server-enforced `?blind=true`.
- `GET /api/candidates/export` — RFC-4180 CSV export honoring `?blind=true` + audit log entry.
- `PATCH /api/candidates/[id]/decision` — human override requiring 10+ character justification.
- `POST /api/rubric/generate` — Gemini JD-to-Fair-Rubric (100% weight) + bias scanner.
- `GET/POST /api/ai/manage` — live AI Ops snapshot + `audit`, `probe_gemini`, and `sync_jobs`.
- `GET/POST /api/ai/status` — live Gemini telemetry and connectivity probe.

## 4. Live Multi-Source Job Discovery (`POST /api/matches/sync`)

Queries **Jobicy**, **Remotive**, and **Arbeitnow** in parallel, validates URLs/timestamps, normalizes company names, deduplicates cross-source listings, computes explainable hybrid scores (`0.50 Semantic + 0.30 Skill + 0.10 Preference + 0.10 Freshness`), and upserts top results to SQLite and Supabase.
