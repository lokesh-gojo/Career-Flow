# CareerFlow AI — Master Technical Documentation Handbook

**Version:** 1.0  
**Repository:** `https://github.com/lokesh-gojo/Career-Flow.git`  
**Theme:** Navy Blue & Shades of Blue (`#0B1F44`, `#1E3A8A`, `#2563EB`, `#60A5FA`, `#DBEAFE`, `#F4F7FC`)  
**Brand Assets:** `public/logo.jpg` (UI Logo), `app/icon.jpg` (Favicon)

---

## 1. System Overview & Tech Stack

CareerFlow AI is a unified **Skills-First Proof-of-Work Hiring, Acadex LMS & Live Job Discovery Platform** built with strict human-in-the-loop oversight and zero biometric/emotion scoring (aligned with EU AI Act Art. 5 / Art. 50 and India DPDP Act 2023).

| Layer | Technology | Role |
| --- | --- | --- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript 5.8 (strict) | SSR/client UI, middleware route protection, Node.js API routes |
| **Styling & 3D UX** | Tailwind CSS v4, Radix UI, Lucide Icons, CSS 3D (`requestAnimationFrame`) | Navy blue theme, zero-lag `TiltCard3D`, `EvidencePrism3D`, responsive layout |
| **Charts & PDF** | Recharts, `unpdf` | Fairness adverse-impact charts & real PDF text extraction |
| **Primary Local DB** | Node built-in SQLite (`node:sqlite`, `data/careerflow.db`) | Zero-setup local durability, sessions, audit logs, LMS, grading runs |
| **Cloud DB & Sync** | Supabase PostgreSQL (`001`–`005` migrations, RLS enabled) | Dual-sync cloud persistence for candidates, jobs, ESCO skills, rubrics, audits, LMS |
| **AI Orchestrator** | Google Gemini REST API (`gemini-3.5-flash-lite` → `gemini-3.6-flash`) | Repo grading, STAR briefs, JD rubric + bias scan, adaptive questions, security triage, AI Ops audit |
| **External Feeds** | GitHub REST API, EU ESCO API, Jobicy, Remotive, Arbeitnow | Commit verification, skill normalization, live multi-source job discovery |
| **Email Service** | Resend REST API (`RESEND_API_KEY`) | Final HR Interview selection emails (safe `dry_run` fallback when unconfigured) |
| **Validation & Testing** | Zod v4, Vitest v5 (`16 files, 106 tests`) | Strict input validation, unit & API integration tests |

---

## 2. High-Level Architecture

```mermaid
flowchart TD
    Browser["Browser (Candidate / Student / Recruiter)"] --> MW["middleware.ts (protects /recruiter/*)"]
    MW --> Pages["App Router Pages (13 Routes)"]
    Pages --> API["API Routes (33+ Endpoints)"]
    API --> Auth["Signed Cookies (cf_session / cf_recruiter)"]
    API --> AI["Gemini Orchestrator + Static Security/Fairness Engines"]
    API --> DB["SQLite (careerflow.db)"]
    DB --> SB["Supabase PostgreSQL (Dual-Sync + RLS)"]
    API --> Ext["GitHub / ESCO / Jobicy / Remotive / Arbeitnow / Resend"]
```

---

## 3. Repository Structure

```text
app/
  page.tsx                       # 3D Proof-of-Work Home & Ecosystem Rail
  apply/page.tsx                 # Step 1: Intake & EU AI Act / DPDP Consent
  task/page.tsx                  # Step 2: Task Templates, ESCO Lookup & Fair Rubric
  submit/page.tsx                # Step 3: GitHub Repo, Video Monitor & Verification Pipeline
  interview/page.tsx             # Step 4: Adaptive Probing + Non-Biometric Integrity Guard
  candidate/dashboard/page.tsx   # Growth Hub, Counterfactuals, Badges & Job Matches
  lms/page.tsx                   # Acadex LMS (3D Course Cards, Quizzes, JS Sandbox, XP)
  glossary/page.tsx              # 100-Term Searchable Glossary (51 Discovery + 49 Hiring)
  recruiter/login/page.tsx       # Named Reviewer Sign-In
  recruiter/dashboard/page.tsx   # 3-Band Shortlist, Proxy-Blind Toggle, Overrides
  recruiter/rubric-builder/      # Gemini JD-to-Fair-Rubric + Bias Scanner
  recruiter/fairness/page.tsx    # Four-Fifths (0.80) Adverse Impact Monitor
  recruiter/ai-ops/page.tsx      # AI Operations Control Plane
  api/                           # Backend REST endpoints (see Section 5)
components/
  candidate/                     # Process stepper, VideoMonitorAnalyzer, useIntegrityGuard, QR badge
  recruiter/                     # CitedVideoPlayer
  shared/                        # Navbar, Footer, EvidencePrism3D, CommandPalette, PortalProvider
  ui/                            # Radix primitives + zero-lag TiltCard3D
lib/
  types.ts, mock-data.ts, lms-data.ts, api.ts, utils.ts
  server/
    auth.ts, db.ts, seed.ts, repositories.ts, lms-repositories.ts, schemas.ts, redact.ts
    gemini.ts, repo-grader.ts, video-monitor.ts, evaluation.ts, github.ts
    security-scan.ts, plagiarism.ts, malpractice.ts, email.ts, live-jobs.ts, supabase.ts
docs/
  api-contract.md, starter-tasks.json, workflow-and-pipeline.md
  anudip-workflow-document.md, technical-handbook.md
supabase/migrations/
  001_initial_schema.sql         # Core tables + pgvector + RLS
  002_esco_and_online_data.sql   # ESCO taxonomy cache
  003_audit_logs.sql             # Immutable decision/action trail
  004_grading_runs.sql           # Repo & video grading history
  005_acadex_lms.sql             # Courses, enrollments, quizzes, XP
tests/
  unit/ (8 files) + api/ (8 files) = 16 test files, 106 tests
```

---

## 4. Database Schema (SQLite + Supabase PostgreSQL)

All Supabase tables enforce **Row-Level Security (RLS)**.

| Table | Purpose |
| --- | --- |
| `candidates` | Core candidate record, `band`, `abstention_flag`, `evidence_score`, `risk_signals_json`, `recruiter_decision`, `star_brief_json`, `timestamps_json` |
| `portal_progress` | Per-session isolated candidate progress (`session_id` key) |
| `task_briefs` | 4 track templates with `starter_repo_url`, deliverables, and `rubric_json` |
| `adaptive_questions` | Track-specific Step 4 follow-up prompts |
| `job_matches` | Normalized live & curated roles with hybrid score (`0.50/0.30/0.10/0.10`) |
| `esco_skills` | Cached canonical EU ESCO skill URIs (`68` seeded rows) |
| `rubrics` | Saved recruiter JD-to-Fair-Rubric drafts & bias warnings |
| `fairness_cohorts` / `proxy_variables` / `skill_scarcity` / `emerging_skill_clusters` | Fairness audit metrics & market analytics |
| `grading_runs` | Persisted AI & deterministic repo/video grader snapshots |
| `audit_logs` | Permanent log of decisions, overrides, AI Ops actions, CSV exports, and HR emails |
| `lms_courses` / `lms_enrollments` / `lms_quizzes` / `lms_profiles` | Acadex LMS state and XP progression |

---

## 5. Complete API Endpoint Reference

### Public & Candidate Endpoints
| Method & Path | Description |
| --- | --- |
| `GET /api/health` | SQLite counts, Supabase connectivity/sync diagnostics, Gemini telemetry |
| `GET /api/ai/status` | Live Gemini diagnostics (`modelChain`, latency, success/failover/fallback counts) |
| `GET/PUT/DELETE /api/progress` | Session-scoped 4-step candidate progress |
| `GET /api/me/candidate` | Signed-in candidate's own evaluated record |
| `GET /api/task` | Task templates and rubrics (`?track=`) |
| `GET /api/skills/esco` | Live EU ESCO lookup (`?q=`, `?track=`, `?list=true`) with Supabase cache fallback |
| `POST /api/resume/extract` | PDF skill extraction via `unpdf` (returns 400 on corrupt PDF) |
| `POST /api/submissions/verify` | Full Step 3 pipeline: Step 1/2 guards → GitHub API → prompt-injection sanitizer → similarity check → malware/security scan → Gemini grader → abstention gate → DB sync |
| `GET /api/interview/questions` | Returns Gemini-tailored Step 4 questions after Step 3, else seeded track prompts |
| `GET /api/matches` | Job matches with `?match_type=` and `?q=` search |
| `POST /api/matches/sync` | Parallel live sync from **Jobicy**, **Remotive**, and **Arbeitnow** with dedup & `provider_status` |
| `GET /api/lms/courses` · `POST .../enroll` · `PATCH .../progress` | Acadex LMS courses & progress |
| `GET /api/lms/quizzes` · `GET .../quizzes/[id]` · `POST .../submit` | Sanitized server-graded quizzes & XP |
| `GET /api/lms/profile` | Session LMS XP & level |

### Recruiter-Protected Endpoints (`401` when signed out)
| Method & Path | Description |
| --- | --- |
| `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | Named reviewer login with signed `cf_recruiter` cookie |
| `GET /api/candidates` · `GET /api/candidates/[id]` | Shortlist & detail; supports `?band=`, `?q=`, and server-enforced `?blind=true` |
| `GET /api/candidates/export` | RFC-4180 CSV export honoring `?blind=true` + audit log |
| `PATCH /api/candidates/[id]/decision` | Record decision; override requires 10+ char note; auto-triggers HR email on `shortlisted` |
| `POST /api/candidates/[id]/invite` | Send/re-send Final HR Interview selection email |
| `PATCH /api/candidates/[id]/counterfactuals/[cfId]` | Toggle counterfactual item completion |
| `GET/PUT /api/rubric` · `POST /api/rubric/generate` | Rubric persistence & Gemini JD-to-Fair-Rubric + bias scanner |
| `GET /api/fairness` · `PATCH .../proxies/[id]` · `PATCH .../emerging-skills/[id]` | Four-fifths (`0.80`) adverse impact & proxy controls |
| `POST /api/grader/run` | Recruiter re-grade trigger |
| `GET /api/audit` | Immutable audit trail |
| `POST /api/ai/status` | Live Gemini connectivity & latency probe |
| `GET/POST /api/ai/manage` | AI Ops snapshot + actions: `audit`, `probe_gemini`, `sync_jobs` |

---

## 6. AI Engine, Security & Fairness Guardrails

1. **Gemini Orchestrator (`lib/server/gemini.ts`)**
   - Live-verified failover chain: **`gemini-3.5-flash-lite`** (fast primary, ~1.2s) → **`gemini-3.6-flash`** (failover, ~5.1s).
   - Tracks `totalCalls`, `successCount`, `failoverCount`, `fallbackCount`, `lastLatencyMs`, `lastUsedModel`, and `lastError`.
   - Always strips markdown code fences and parses strict JSON; degrades cleanly to deterministic engines on timeout/429/offline.
2. **Malware & Unsafe-Code Scanner (`lib/server/security-scan.ts`)**
   - 8 static rules (`SEC-001`–`SEC-008`): reverse shells, `curl|bash`, `rm -rf /`, cryptominers, obfuscated `eval`/`base64`, env exfiltration, hardcoded API keys/tokens, and prompt injections.
   - Combined with Gemini triage; `blocked` submissions automatically route to `human_review` with `abstention_flag = true`.
3. **Plagiarism / Similarity (`lib/server/plagiarism.ts`)**
   - Token cosine similarity across cohort submissions + exact duplicate GitHub URL detection (99% flag).
4. **Malpractice Integrity Guard (`components/candidate/use-integrity-guard.ts`, `lib/server/malpractice.ts`)**
   - Non-biometric only: monitors paste events, paste-length ratio, tab-visibility switches, and generic AI boilerplate phrases. **Strictly `auto_ban: false`** — surfaces human-review signals only.
5. **Fairness & Privacy Controls**
   - Zero facial emotion, eye-contact, or vocal-stress scoring anywhere in the codebase.
   - Server-enforced Proxy-Blind redaction (`lib/server/redact.ts`) strips PII before JSON leaves the API.
   - Explicit `INSUFFICIENT_EVIDENCE` abstention when repo is 404, code is too thin, or Step 4 is incomplete.

---

## 7. Environment Variables (`.env.local` — never commit)

```env
RECRUITER_PASSWORD=your-strong-password
GEMINI_API_KEY=your-gemini-api-key
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
# Optional: Live Final HR Interview emails
RESEND_API_KEY=re_...
EMAIL_FROM="CareerFlow AI <onboarding@resend.dev>"
# Optional: Higher GitHub API rate limits
GITHUB_TOKEN=ghp_...
```

---

## 8. Commands & Troubleshooting

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start dev server (`http://localhost:3000`) |
| `npm run typecheck` | TypeScript strict check (`tsc --noEmit`) |
| `npm run lint` | ESLint check (`next lint`) |
| `npm run test` | Run all 16 Vitest suites (`106` tests) |
| `npm run build` | Production build |
| `npm run seed:supabase` | Fetch live jobs/ESCO & sync SQLite → Supabase |

- **Windows PowerShell:** Use `npm.cmd` / `npx.cmd` instead of `npm.ps1`.
- **`POST /api/submissions/verify` returns 400:** Complete Step 1 (`/apply` + AI consent) and Step 2 (`/task`) first.
- **Email shows `dry_run`:** Expected until `RESEND_API_KEY` is added to `.env.local`.
- **Arbeitnow sync timeout:** Non-fatal; Jobicy and Remotive continue syncing cleanly and `provider_status` reports each feed individually.
