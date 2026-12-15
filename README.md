# CareerFlow AI — Proof-of-Work Hiring & LMS Evaluation Platform

A full-stack **Next.js 15 (App Router) + TypeScript + SQLite** application implementing a skills-focused, bias-audited hiring and LMS evaluation workflow for both **Candidates / Students** and **Recruiters / LMS Instructors**.

---

## Core Capabilities

### Candidate / Student Flow
- **4-Step Proof-of-Work Pipeline** (`/`):
  1. **Apply (`/apply`)**: Native application form, optional PDF resume skill-extraction preview, and mandatory AI transparency & fairness consent.
  2. **Complete Task (`/task`)**: Practical assignment brief, starter repository link, deliverables, and transparent competency rubric weights.
  3. **Submit Task (`/submit`)**: GitHub repository & live demo URL validation, MP4/WebM walkthrough upload, and a 4-stage verification pipeline (Privacy Shield, AST Clone Check, Speech-vs-Screen Authenticity, STAR Brief Generation).
  4. **Adaptive Video Interview (`/interview`)**: 3 targeted follow-up probing questions grounded in Step 3 walkthrough gaps, with **Video**, **Audio-only**, and **Text Fallback** accessibility modes.
- **Candidate Growth & CareerFlow Hub (`/candidate/dashboard`)**:
  - Actionable counterfactual feedback checklist showing exact missing proof required to move up an evaluation band.
  - Verified proof-of-work skill badges with deterministic QR credential certificates.
  - Explainable hybrid job matches (`0.50 Semantic + 0.30 Skill + 0.10 Preference + 0.10 Freshness`) across Direct Fit and Adjacent Opportunities.

### Recruiter / LMS Workspace
- **Shortlist & 3-Band Evidence Dashboard (`/recruiter/dashboard`)**:
  - Filterable candidate bands (**Top Band**, **Human Review / Abstained**, **Below Cutoff**).
  - Global **Proxy-Blind Review** toggle masking candidate names, institutions, and timeline gaps.
- **60-Second Cited STAR Brief Review (`/recruiter/candidates/[id]`)**:
  - Split-screen walkthrough player with clickable `[MM:SS]` timestamp claims.
  - Personal Action ownership signal (`"I"` vs `"we"` ratio), Step 4 probing Q&A accordion, and Trust & Integrity Risk Panel (`pgvector` AST similarity & speech-vs-screen consistency).
  - Human-oversight decision bar (`Shortlist`, `Request More Evidence`, `Reject`) enforcing a justification note (10+ characters) when overriding the AI band.
- **Fair Rubric Builder (`/recruiter/rubric-builder`)**:
  - Converts unstructured job descriptions or LMS prompts into weighted Must-Have / Nice-to-Have criteria with weight normalization and one-click proxy/bias phrase replacement.
- **Fairness Audit & Skill Scarcity Radar (`/recruiter/fairness`)**:
  - Continuous EEOC four-fifths (`0.80`) adverse impact monitoring with drift simulation.
  - Proxy variable exclusion toggles, employer demand vs. verified supply chart, and emerging skill taxonomy approval queue.

---

## Responsible AI Design Principles
- **Zero emotion, gaze, or facial scoring**: AI only structures code and transcript evidence into cited STAR timestamps.
- **Explicit abstention**: Incomplete or low-signal submissions abstain into **Human Review** rather than generating fabricated low scores.
- **Human-in-the-loop oversight**: Risk signals never auto-reject candidates, and AI band overrides require documented justification.

---

## Tech Stack
- **Framework**: Next.js 15 (App Router), React 19, TypeScript (`strict: true`)
- **Styling & UI**: Tailwind CSS v4, Radix UI primitives (`accordion`, `checkbox`, `dialog`, `progress`, `slider`, `switch`, `tabs`), Lucide icons
- **Charts**: Recharts
- **Backend & Persistence**: Next.js API Route Handlers (`app/api/*`) backed by Node.js built-in SQLite (`node:sqlite` `DatabaseSync`) at `data/careerflow.db` (auto-created and seeded on first request)

---

## Demo Status — What Is Real and What Is Simulated

This is a prototype. Every screen labels generated evidence with a **Simulated (demo)** badge.

| Real today | Simulated (Phase 1 work) |
| :--- | :--- |
| Per-applicant sessions and data isolation | Privacy Shield, code-clone and speech-vs-screen checks |
| Recruiter sign-in on every recruiter API | Walkthrough video, STAR claims and timestamps |
| Server-side step tracking; empty Step 4 answers abstain to Human Review | Evidence score formula and integrity numbers |
| Strict GitHub URL check, input validation (400 on bad input) | Fairness cohorts, drift scenario, skill scarcity |
| Server-side Proxy-Blind redaction | Job matches and QR credential hashes |
| Resume skills read from real PDF text; whole-word bias scanner | JD-specific rubric generation (returns the default rubric) |

---

## Access Control

- **Candidates** get a signed, HTTP-only `cf_candidate` session cookie on first visit. Each session can read and change only its own progress and record (`/api/progress`, `/api/me/candidate`). The server decides which steps are complete; step flags sent by the browser are ignored.
- **Recruiters** sign in at `/recruiter/login`. The password comes from `RECRUITER_PASSWORD` (local default: `recruiter-demo`; in production, sign-in is disabled until it is set). Sessions last 12 hours.
- **Proxy-Blind review** removes names, emails, colleges and gap notes on the server (`?blind=true`) before data reaches the browser.

---

## API Endpoints

🔒 = recruiter sign-in required. 👤 = scoped to the caller's own candidate session.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | SQLite health check and seeded record counts |
| `POST` | `/api/auth/login` | Recruiter sign-in (`{ "password": "..." }`) |
| `POST` | `/api/auth/logout` | Recruiter sign-out |
| `GET` | `/api/auth/me` | `{ recruiter: boolean }` |
| `GET` | `/api/task` | Active practical task brief and competency rubric |
| `GET` | `/api/interview/questions` | Step 4 adaptive follow-up questions |
| `GET`, `PUT`, `DELETE` | `/api/progress` 👤 | Read, update, or withdraw your own application |
| `GET` | `/api/me/candidate` 👤 | Your own evaluation record (404 before Step 3) |
| `POST` | `/api/resume/extract` | Upload a PDF (≤ 5 MB) and preview skills found in its text |
| `POST` | `/api/submissions/verify` 👤 | Step 3: validate GitHub/demo URLs and create your candidate record |
| `GET` | `/api/candidates` 🔒 | List candidates (`?band=`, `?q=`, `?blind=true`) |
| `GET` | `/api/candidates/[id]` 🔒 | One candidate record (`?blind=true`) |
| `PATCH` | `/api/candidates/[id]/decision` 🔒 | Record a decision; overriding the AI band needs a 10+ character note |
| `PATCH` | `/api/candidates/[id]/counterfactuals/[cfId]` 👤🔒 | Toggle a feedback checklist item (owner or recruiter) |
| `GET` | `/api/matches` | Sample job matches (`?match_type=`) |
| `GET`, `PUT` | `/api/rubric` 🔒 | Read or save the rubric draft (weights: integers 0–100) |
| `POST` | `/api/rubric/generate` 🔒 | Scan a JD for proxy-bias phrases and create a draft rubric |
| `GET` | `/api/fairness` 🔒 | Fairness snapshot (sample data) |
| `PATCH` | `/api/fairness/proxies/[id]` 🔒 | Toggle proxy variable exclusion |
| `PATCH` | `/api/fairness/emerging-skills/[id]` 🔒 | Approve or dismiss emerging skill clusters |

Errors use `{ "error": "message" }` with 400 (bad input), 401 (sign-in required), 403 (not yours), 404, 413 (file too large) or 503 (sign-in not configured).

---

## Getting Started

### Prerequisites
- **Node.js v22.5+** (tested on **Node.js v24.14.1**, required for built-in `node:sqlite`)
- **npm**

### Install & Run Locally
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. The SQLite database (`data/careerflow.db`) initializes and seeds automatically on the first API call. Recruiter pages ask for the password `recruiter-demo` locally.

### Environment Variables

Copy `.env.example` to `.env.local` and adjust:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `RECRUITER_PASSWORD` | `recruiter-demo` (dev only) | Recruiter sign-in password. **Required in production.** |
| `SESSION_SECRET` | random, saved to `data/.session-secret` | Key for signing session cookies. Set it in production so sessions survive redeploys. |
| `DB_PATH` | `data/careerflow.db` | SQLite file location (tests use a temp file). |

### Scripts
- `npm run dev` — Start development server
- `npm run build` — Build production bundle
- `npm run start` — Start production server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run Next.js ESLint checks
- `npm test` — Run the Vitest unit and API test suite (`tests/`)

---

## Project Structure

```text
├── app/
│   ├── api/                 # Next.js API route handlers (SQLite-backed)
│   ├── apply/               # Step 1: Candidate application & AI consent
│   ├── candidate/dashboard/ # Candidate Growth Hub & CareerFlow matches
│   ├── interview/           # Step 4: Adaptive STAR probing interview
│   ├── recruiter/
│   │   ├── candidates/[id]/ # Split-screen video + 60s STAR brief review
│   │   ├── dashboard/       # 3-band shortlist & Proxy-Blind review table
│   │   ├── fairness/        # Four-fifths audit & skill scarcity radar
│   │   └── rubric-builder/  # JD-to-rubric & proxy bias scanner
│   ├── submit/              # Step 3: Repo/video upload & verification pipeline
│   └── task/                # Step 2: Practical assignment brief & rubric
├── components/
│   ├── candidate/           # Stepper & QR verifiable badge modal
│   ├── recruiter/           # Cited walkthrough video player
│   ├── shared/              # Navbar, footer, countdown badge, PortalProvider
│   └── ui/                  # Radix-backed UI primitives
└── lib/
    ├── server/              # SQLite schema, auto-seeding, repositories, evaluation
    ├── api.ts               # Typed client API wrappers
    ├── mock-data.ts         # Initial seed fixtures
    ├── types.ts             # Shared TypeScript interfaces
    └── utils.ts             # URL, timestamp, and className utilities
```
