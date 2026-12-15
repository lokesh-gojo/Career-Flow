# Phase 0 Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the CareerFlow prototype safe for multiple users and honest about simulated evidence, with tests in CI.

**Architecture:** One auth module (`lib/server/auth.ts`) signs cookies with HMAC-SHA256 and exposes `requireCandidateSession` / `requireRecruiter` used by every route. Routes read bodies through `readJson` (400 on bad JSON) and Zod schemas. The evaluation module derives step completion and scoring on the server from validated data only. The UI gains a recruiter login page, `SimulatedBadge` labels and a server-side blind flag.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, `node:sqlite`, Zod 4, `unpdf`, Vitest 4.

**Spec:** `docs/superpowers/specs/2026-12-15-phase0-hardening-design.md`

## Global Constraints

- Node ≥ 22.5 (`node:sqlite`); CI uses Node 24.
- Cookies: `cf_candidate` (session id, 1 year), `cf_recruiter` (expiry, 12 h); `httpOnly`, `sameSite: "lax"`, `secure` in production, `path: "/"`.
- `RECRUITER_PASSWORD` dev default `recruiter-demo`; in `NODE_ENV=production` with no value, login returns 503.
- `SESSION_SECRET` else persisted random secret at `data/.session-secret`.
- Applicant id format: `APP-2026-` + 6 chars from `ABCDEFGHJKMNPQRSTVWXYZ23456789`.
- Valid Step 4 answer: `recorded === true` and (text: trimmed transcript ≥ 20 chars; audio/video: `duration_sec ≥ 10`).
- Rubric criterion: `weight` integer 0–100; 1–20 criteria; non-empty `name`.
- Resume: ≤ 5 MB, bytes start with `%PDF-`.
- Label copy: `Simulated (demo)`.
- `DB_PATH` env overrides `data/careerflow.db` (tests use a temp file).

## Review Focus

1. Two browsers using the app at once — each must see only its own progress (Task 3 test `isolates two sessions`).
2. A candidate who finishes the flow, then edits progress via PUT — submission URL and step flags must not change (Task 3 test `ignores client step flags and submission`).
3. Blind-mode search for a candidate's real name must return nothing (Task 5 test `blind search ignores names`).
4. Recruiter cookie forged or expired — 401 (Task 2 tests `rejects tampered token` / `rejects expired token`).
5. A scanned PDF with no text layer — returns `[]` skills and a note, not 500 (Task 6 test `returns empty skills for PDF without text`).

---

### Task 1: Test harness, request helpers, configurable DB

**Files:**
- Modify: `package.json` (add `vitest`, `zod`, `unpdf`; script `"test": "vitest run"`), `lib/server/db.ts`, `lib/server/http.ts`, `lib/utils.ts`, `.github/workflows/ci.yml`, `.gitignore`
- Create: `vitest.config.ts`, `tests/setup.ts`, `tests/unit/utils.test.ts`

**Interfaces:**
- Produces: `class HttpError extends Error { status: number }`; `readJson<T>(req: Request, schema: z.ZodType<T>): Promise<T>` (throws `HttpError(400)` on bad JSON / schema fail, message lists the first issue); `handle(fn: () => Promise<Response>): Promise<Response>` (maps `HttpError` → its status, others → 500 "Internal server error"); `isValidGitHubRepoUrl(url): boolean` (https only, host `github.com`/`www.github.com`, ≥ 2 path segments); `resetDbForTests(): void` closing and clearing the cached DB.
- `tests/setup.ts` sets `DB_PATH` to a fresh temp file per test file and `SESSION_SECRET="test-secret"`.

- [ ] Step 1: Tests — `isValidGitHubRepoUrl` true for `https://github.com/a/b`, false for `https://evil-github.com.attacker.io/a/b`, `http://github.com/a/b`, `https://github.com/a`; `readJson` throws status 400 for body `"{bad"`.
- [ ] Step 2: Run `npx vitest run tests/unit/utils.test.ts` → FAIL.
- [ ] Step 3: Implement; `getDb` reads `process.env.DB_PATH`.
- [ ] Step 4: Run → PASS. Add `npm test` step to CI before build.
- [ ] Step 5: Commit.

### Task 2: Signed sessions and recruiter auth

**Files:**
- Create: `lib/server/auth.ts`, `app/api/auth/login/route.ts`, `app/api/auth/logout/route.ts`, `app/api/auth/me/route.ts`, `middleware.ts`, `tests/unit/auth.test.ts`

**Interfaces:**
- Produces: `sign(value: string): string`, `verify(token: string): string | null` (timing-safe); `getCandidateSessionId(req: Request): string | null`; `ensureCandidateSession(req): { id: string; setCookie?: string }`; `isRecruiter(req: Request): boolean`; `requireRecruiter(req): void` (throws `HttpError(401, "Recruiter sign-in required.")`); `withSessionCookie(res: Response, setCookie?: string): Response`.
- `POST /api/auth/login {password}` → 200 + cookie, 401 wrong, 503 unconfigured in prod. `GET /api/auth/me` → `{ recruiter: boolean }`.
- `middleware.ts` matcher `/recruiter/:path*` except `/recruiter/login`; redirects to `/recruiter/login?next=<path>` if `cf_recruiter` absent.

- [ ] Step 1: Tests — round-trip sign/verify; `rejects tampered token`; `rejects expired token` (recruiter token with past expiry → `isRecruiter` false); login route returns 401 for wrong password and sets cookie for `recruiter-demo`.
- [ ] Step 2: Run → FAIL. Step 3: Implement. Step 4: Run → PASS. Step 5: Commit.

### Task 3: Per-session progress and server-decided steps

**Files:**
- Modify: `lib/server/repositories.ts` (`getPortalProgress(sessionId)`, `savePortalProgress(sessionId, p)`, `deleteCandidate(id)`), `lib/server/seed.ts` (stop seeding `'default'` row), `lib/server/evaluation.ts`, `app/api/progress/route.ts`, `app/api/submissions/verify/route.ts`
- Create: `lib/server/schemas.ts`, `tests/api/progress.test.ts`, `tests/unit/evaluation.test.ts`

**Interfaces:**
- Produces: `isValidAnswer(a): boolean`; `deriveProgress(prev: CandidatePortalProgress, patch: ProgressPatch): CandidatePortalProgress` — accepts only `applicant_profile`, `step2_completed`, `interview_answers`, `submission.video_preview_url`; sets `step1_completed` from profile (name, email, consent); `step4_completed = questions.every(q => isValidAnswer(answers[q.id]))`; never changes `applicant_id`, `step3_completed`, other submission fields. `generateApplicantId(exists: (id) => boolean): string`. `buildCandidateRecordFromProgress` counts only valid answers; abstains (band `human_review`, score null) unless step 4 complete.
- GET/PUT/DELETE `/api/progress` operate on the caller's session row (created on first request), setting the cookie if new. DELETE removes only the caller's own candidate.
- Verify route returns checks with `status: "simulated"`.

- [ ] Step 1: Tests — `isolates two sessions`; `ignores client step flags and submission` (PUT `{applicant_id:"APP-2026-317", step3_completed:true, step4_completed:true, submission:{github_url:"x"}}` leaves them unchanged and seeded APP-2026-317 untouched); `DELETE only removes own candidate`; `blank answers abstain` (3 recorded text answers `""` → `step4_completed` false, band `human_review`, score null); `generateApplicantId` 1000 ids unique and match format; verify rejects evil host with 400.
- [ ] Step 2: FAIL. Step 3: Implement. Step 4: PASS. Step 5: Commit.

### Task 4: Validate recruiter writes

**Files:**
- Modify: `app/api/candidates/[id]/decision/route.ts`, `app/api/candidates/[id]/counterfactuals/[cfId]/route.ts`, `app/api/rubric/route.ts`, `app/api/rubric/generate/route.ts`, `app/api/fairness/route.ts`, `app/api/fairness/proxies/[id]/route.ts`, `app/api/fairness/emerging-skills/[id]/route.ts`
- Create: `tests/api/recruiter.test.ts`

**Interfaces:**
- Consumes: `requireRecruiter`, `readJson`, `handle`. Counterfactual toggle allowed if `isRecruiter(req)` or caller session's `applicant_id === id`, else 403.
- Rubric schema per Global Constraints.

- [ ] Step 1: Tests — each listed route returns 401 without cookie; decision works with cookie; rubric PUT with weight 999 or -50 → 400; malformed JSON → 400; counterfactual toggle from another candidate session → 403.
- [ ] Step 2: FAIL. Step 3: Implement. Step 4: PASS. Step 5: Commit.

### Task 5: Server-side blind review and own-record endpoint

**Files:**
- Modify: `app/api/candidates/route.ts`, `app/api/candidates/[id]/route.ts`
- Create: `lib/server/redact.ts`, `app/api/me/candidate/route.ts`, `tests/api/candidates.test.ts`

**Interfaces:**
- Produces: `redactCandidate(c: CandidateRecord): CandidateRecord` → `full_name = blind_label`, `email = ""`, `college = "Hidden (blind review)"`, `resume_gap_note = null`. `?blind=true` applies it; blind search haystack is `blind_label applicant_id role_track` only. `GET /api/me/candidate` → caller's own record or 404.

- [ ] Step 1: Tests — blind list contains no seeded real names/emails; `blind search ignores names` (`?blind=true&q=Aarav` → `[]`); `/api/me/candidate` 404 for new session, returns own record after verify.
- [ ] Step 2: FAIL. Step 3: Implement. Step 4: PASS. Step 5: Commit.

### Task 6: Detection rules — bias scanner and real resume parsing

**Files:**
- Modify: `lib/server/evaluation.ts`, `app/api/resume/extract/route.ts`, `lib/api.ts` (drop `extractSkillsFromResumeFilename`)
- Create: `tests/unit/detection.test.ts`, `tests/api/resume.test.ts`

**Interfaces:**
- Produces: `extractSkillsFromText(text: string): string[]` (word/phrase regexes, no defaults); `extractPdfText(bytes: Uint8Array): Promise<string>` via `unpdf`. Resume route: multipart only; returns `{ filename, extracted_skills, note? }`.
- Bias triggers: `\b(rockstar|ninja)s?\b`, `\b\d+\+?\s*years\b` with ≥ 10, `\b(iit|nit)s?\b`, `tier[- ]?1`, `top[- ]tier (college|institute|university)`, `premier institut`, `no (career )?gaps?`, `career gaps?`, `gap in employment`, `continuous employment`.

- [ ] Step 1: Tests — "Write unit tests and maintain community docs" → no pedigree warning; "gap analysis" → no gap warning; "IIT/NIT graduates only" → pedigree warning; "no career gaps" → gap warning; `extractSkillsFromText("email maintain latest")` → `[]`; "Built with FastAPI and Docker" → includes `FastAPI`, `Docker`; resume route 400 for 5-byte junk, 400 for > 5 MB, `returns empty skills for PDF without text` using a minimal generated PDF.
- [ ] Step 2: FAIL. Step 3: Implement. Step 4: PASS. Step 5: Commit.

### Task 7: UI — login, client wiring, Simulated labels

**Files:**
- Create: `app/recruiter/login/page.tsx`, `components/shared/simulated-badge.tsx`, `app/icon.svg`
- Modify: `components/shared/portal-provider.tsx` (candidates start `[]`, fetched only on recruiter routes with `blind` param, refetched on blind toggle; 401 → `router.push("/recruiter/login")`; add `myCandidate` from `/api/me/candidate`), `lib/api.ts`, `components/shared/navbar.tsx` (Sign out for recruiters), `app/candidate/dashboard/page.tsx` (own record + labelled sample previews from `INITIAL_CANDIDATES`), `app/submit/page.tsx`, `app/recruiter/candidates/[id]/page.tsx`, `app/recruiter/fairness/page.tsx`, `components/candidate/qr-certificate-modal.tsx`, `app/apply/page.tsx` (label for unlabeled input), `README.md`

**Interfaces:** Consumes Tasks 2–6 endpoints. `<SimulatedBadge title?: string />` renders `Simulated (demo)`.

- [ ] Step 1: Implement.
- [ ] Step 2: `npm run typecheck && npm run lint && npm test && npm run build` → all pass.
- [ ] Step 3: Playwright smoke script (scratchpad): candidate flow apply→task→submit→interview in two contexts sees separate data; recruiter redirect to login, sign in, dashboard lists candidates, blind toggle hides names in network response. Screenshot key pages.
- [ ] Step 4: Commit and push branch `claude/phase0-hardening`.
