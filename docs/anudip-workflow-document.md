# CareerFlow AI × Anudip — Detailed Project Workflow Document

**Repository:** `https://github.com/lokesh-gojo/Career-Flow.git`  
**Branch:** `main` (latest pushed commit: `06246c6`; subsequent local additions ready to push)  
**Product:** Skills-First Proof-of-Work AI Hiring, Acadex LMS & Job Discovery Platform

---

## 1. End-to-End Project Workflow

```mermaid
flowchart LR
    P1["Phase 1: Schema & Contracts"] --> P2["Phase 2: 4-Step Candidate Portal"]
    P2 --> P3["Phase 3: AI Grader, Security & Integrity"]
    P3 --> P4["Phase 4: Recruiter Console, Fairness, LMS & Jobs"]
    P4 --> P5["Phase 5: QA, Docs & Deployment"]
```

---

## 2. Day-by-Day Work Log (Task Level, Grounded in Git History)

| Date | Commit | Work Completed (Task Level) |
| --- | --- | --- |
| **2026-12-11** | `268dc5c` | Initial repository setup, baseline folder layout, Git remote configuration (`Career-Flow`). |
| **2026-12-14** | `e936589` | Built CareerFlow AI Next.js 15 App Router frontend (`/`, `/apply`, `/task`, `/submit`, `/interview`, `/candidate/dashboard`, `/recruiter/*`) and initial SQLite (`node:sqlite`) API backend. |
| **2026-12-14** | `ef4597a` | Authored initial project `README.md` with setup instructions and feature overview. |
| **2026-12-14** | `ce0478f` | **Phase 1 foundations:** Created `docs/api-contract.md`, `supabase/migrations/001_initial_schema.sql` (with RLS), `docs/starter-tasks.json` (template tracks & 0–5 rubrics), and GitHub Actions CI workflow. |
| **2026-12-15** | `36c4cd1` | **Phase 0 security & hardening:** Added signed-cookie recruiter auth (`middleware.ts`, `lib/server/auth.ts`), isolated per-candidate sessions (`cf_session`), Zod validation (`lib/server/schemas.ts`), server-enforced Proxy-Blind redaction (`lib/server/redact.ts`), real PDF parsing via `unpdf`, whole-word bias scanner fixes, and initial Vitest suite. |
| **2026-12-16** | `5e4920b` | **Data, APIs & UX upgrade:** Integrated live Remotive + Arbeitnow job APIs, EU ESCO taxonomy API + Supabase cache (`002_esco_and_online_data.sql`), live GitHub repo/commit verification, Supabase dual-sync (`scripts/sync-supabase.mjs`), 3D UI primitives (`TiltCard3D`, `EvidencePrism3D`), expanded suite to 87 tests. |
| **2026-12-29** | `f584902` | **AI Grader, Acadex LMS & Job Discovery:** Built Gemini orchestrator (`lib/server/gemini.ts`) with diagnostics (`/api/ai/status`), AI repo/video grader (`lib/server/repo-grader.ts`, `lib/server/video-monitor.ts`, `components/candidate/video-monitor-analyzer.tsx`), Acadex LMS (`/lms`, `/api/lms/*`, `005_acadex_lms.sql`), named reviewer audit trail (`003_audit_logs.sql`, `004_grading_runs.sql`), Jobicy feed + dedup fixes, ESCO HTTP error cache fallback, 100-term searchable glossary (`/glossary`), fixed `/submit` infinite loop & unhandled `ApiError` overlay, fixed navbar wrapping, updated `starter_repo_url` to live repo. |
| **2026-12-31** | `4b6f9e5` | **3D Spatial UX & AI Ops Control Plane:** Upgraded `TiltCard3D` and `EvidencePrism3D` to zero-lag `requestAnimationFrame` DOM updates, fixed `Hub` / `Ctrl K` navbar overlap, built AI Operations Control Plane (`app/api/ai/manage/route.ts` & `/recruiter/ai-ops`). |
| **2026-12-31** | `06246c6` | **Theme, Gemini 3.6 & Integrity:** Switched entire UI to Navy Blue & shades of blue (27 files), strengthened hero bold typography, removed prism Explode/Reset buttons per review, promoted live-verified `gemini-3.6-flash` failover (`gemini-3.5-flash-lite` → `gemini-3.6-flash`), added cross-submission similarity checker (`lib/server/plagiarism.ts`), proxy-blind CSV export (`/api/candidates/export`), 3D LMS course cards, and `docs/workflow-and-pipeline.md`. |
| **2026-12-31** | *(local, ready to push)* | **Brand, Security, Malpractice & Email:** Applied custom 3D glass **cf** logo (`public/logo.jpg`, `app/icon.jpg`), holographic perspective floor + dual orbital rings in 3D prism, AI malware/security scanner (`lib/server/security-scan.ts`), non-biometric copy-paste & tab-switch malpractice guard (`use-integrity-guard.ts`, `lib/server/malpractice.ts`), Final HR Interview email service (`lib/server/email.ts`, `/api/candidates/[id]/invite`, auto-trigger on `shortlisted`), and verified **16/16 test files, 106/106 tests passing**. |

---

## 3. Team Execution Matrix (4-Person Split)

| Role | Owner | Core Responsibilities | Key Deliverables |
| --- | --- | --- | --- |
| **Team Lead & Integrator** | Lokesh C (Lead) | Architecture, API contracts, PR review, Gemini orchestration, QA, GitHub & deployment | `docs/api-contract.md`, `docs/technical-handbook.md`, `docs/anudip-workflow-document.md`, CI/CD, Supabase migrations, final releases |
| **Frontend & 3D UX** | Member 1 | Candidate 4-step portal, Acadex LMS UI, Glossary, Recruiter Console, Navy Blue theme, 3D spatial UX | `app/**/page.tsx`, `components/shared/evidence-prism-3d.tsx`, `components/ui/tilt-card-3d.tsx`, `components/shared/navbar.tsx` |
| **Backend, Auth & Data** | Member 2 | Next.js API routes, SQLite + Supabase dual-sync, signed cookies, CSV export, Resend email, Job feeds | `app/api/**`, `lib/server/db.ts`, `lib/server/supabase.ts`, `lib/server/auth.ts`, `lib/server/live-jobs.ts`, `lib/server/email.ts` |
| **AI, Fairness & Security** | Member 3 | Gemini grading, STAR briefs, prompt-injection sanitizer, malware scan, similarity check, malpractice guard, fairness math | `lib/server/gemini.ts`, `lib/server/repo-grader.ts`, `lib/server/security-scan.ts`, `lib/server/plagiarism.ts`, `lib/server/malpractice.ts`, `tests/**` |

---

## 4. Development Workflow

1. **Local Setup:**
   ```bash
   npm install
   cp .env.example .env.local   # Add GEMINI_API_KEY, SUPABASE_*, RECRUITER_PASSWORD, optional RESEND_API_KEY
   npm run dev                  # Runs on http://localhost:3000
   ```
2. **Database Sync & Seeding:**
   - SQLite (`data/careerflow.db`) initializes and seeds automatically on first request.
   - Run `npm run seed:supabase` to fetch live jobs + ESCO skills and upsert all tables into Supabase PostgreSQL.
3. **Feature Lifecycle:**
   - Create feature branch from `main` → implement change → keep `.env.local` & `data/` untracked → run verification checks → open PR / merge to `main`.

---

## 5. Testing & Quality Gate Workflow

Run before every commit/PR:

```bash
npm run typecheck   # TypeScript strict check (tsc --noEmit) — 0 errors
npm run lint        # ESLint check (next lint) — 0 warnings/errors
npm run test        # Vitest suite — 16/16 files, 106/106 tests passing
npm run build       # Production Next.js build verification
```

**Automated Coverage Areas:**
- **Unit Tests (`tests/unit/`):** evaluation scoring, bias/resume detection, auth cookies, HTTP error mapping, cross-submission similarity (`plagiarism.test.ts`), static malware rules (`security-scan.test.ts`), malpractice signals (`malpractice.test.ts`), HR email escaping/eligibility (`email.test.ts`).
- **API Integration Tests (`tests/api/`):** session isolation & progress guards, recruiter login/decisions/overrides, server-enforced Proxy-Blind redaction, PDF resume extraction, AI grader/video monitor persistence, Acadex LMS enrollment/quizzes/XP, and core health endpoints.

---

## 6. Deployment Guide

| Layer | Recommended Target | Notes |
| --- | --- | --- |
| **Web App + API Routes** | Vercel (or Node 22+ container on Railway / Cloud Run) | Set env vars from `.env.example`. For serverless hosts, rely on Supabase PostgreSQL as primary durable store (local SQLite is ephemeral on serverless). |
| **Database & RLS** | Supabase PostgreSQL | Apply migrations `001` through `005` in order; verify RLS enabled on every table. |
| **AI Models** | Google Gemini API | Active verified chain: `gemini-3.5-flash-lite` → `gemini-3.6-flash` (monitor via `/recruiter/ai-ops` & `/api/ai/status`). |
| **Email Dispatch** | Resend REST API | Configure `RESEND_API_KEY` and verified `EMAIL_FROM` to switch from `dry_run` to live HR interview emails. |
| **Secrets Hygiene** | Host env vars only | Never commit `.env.local`, `data/careerflow.db`, or `data/.session-secret`. |

---

## 7. GitHub Maintenance & Hygiene

- **Protected `main` policy:** Only merge changes that pass `typecheck`, `lint`, `test`, and `build`.
- **Commit convention:** Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- **Ignored sensitive/local artifacts (`.gitignore`):** `.env.*`, `data/`, `node_modules/`, `.next/`.
- **Health check after deploy:** Verify `GET /api/health` returns `status: "ok"`, `supabase.connected: true`, `gemini.configured: true`, and `failedCount: 0`.
- **Periodic maintenance:**
  - Trigger `POST /api/matches/sync` (or **Sync Live Jobs** in `/recruiter/ai-ops`) to refresh Jobicy/Remotive/Arbeitnow feeds.
  - Run `Ping Gemini` and `Run AI System Audit` in `/recruiter/ai-ops` to track model latency and failover counts.
  - Review `audit_logs` regularly for overrides, exports, and HR interview invites.
