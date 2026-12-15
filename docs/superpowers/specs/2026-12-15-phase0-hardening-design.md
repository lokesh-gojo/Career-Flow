# Phase 0 Hardening — Design

## Intent

CareerFlow AI is a working prototype, but independent testing found bugs that
would damage real data or mislead recruiters: candidates can overwrite or delete
each other's records, every applicant shares one session, recruiter actions need
no login, blank interview answers reach the top band, blind review only hides
names on screen, and simulated checks are presented as real results. Phase 0
makes the existing Next.js + SQLite app safe for more than one user and honest
about what is simulated, before any real AI work (Phase 1) or the move to
Supabase.

## Goals

1. **Per-applicant sessions.** Each browser gets its own signed `cf_candidate`
   cookie. `portal_progress` rows are keyed by that session id; the shared
   `'default'` row is no longer used. A session can read, change and reset only
   its own progress and candidate record.
2. **Recruiter sign-in.** A password from `RECRUITER_PASSWORD` (dev default
   `recruiter-demo`, required in production) issues a signed, expiring
   `cf_recruiter` cookie. All recruiter APIs (candidate list/detail, decisions,
   rubric, fairness writes) return 401 without it. `/recruiter/*` pages
   redirect to `/recruiter/login` when the cookie is absent.
3. **Server-decided progress.** The server ignores client-sent step flags,
   `applicant_id` and Step 3 submission fields. Step 1 completes when name,
   email and AI consent are present; Step 3 only via `/api/submissions/verify`;
   Step 4 only when every question has a valid answer (text ≥ 20 characters,
   or audio/video ≥ 10 s). Insufficient answers abstain to Human Review.
4. **Input validation.** Malformed JSON → 400. Rubric weights must be integers
   0–100 (drafts may be unnormalised). GitHub URLs must be `https` on
   `github.com`/`www.github.com` with owner/repo. Applicant ids are
   `APP-2026-` + 6 random base32 chars, checked for collision.
5. **Server-side blind review.** `?blind=true` on candidate endpoints strips
   name, email, college and gap note before the data leaves the server; search
   in blind mode does not match names or colleges.
6. **Detection rules.** Bias scanner and resume skill matcher use whole-word /
   phrase matching. Resume parsing reads real PDF text (`unpdf`), checks the
   `%PDF-` header and a 5 MB limit, and adds no default skills.
7. **Honest labels.** Simulated checks, timestamps, integrity numbers, fairness
   cohorts and badge hashes show a "Simulated (demo)" label. The verify API
   reports check status `simulated`, not `passed`.
8. **Tests in CI.** Vitest unit tests for evaluation/validation/auth helpers and
   API route tests calling handlers directly against a temp SQLite file.

## Non-goals

Supabase login/database, real GitHub/video/plagiarism/LLM analysis, JD-aware
rubric generation, ATS integrations. These are later phases.

## Anti-goals

- Breaking the demo: the candidate flow and recruiter pages must still work
  end-to-end locally with no configuration.
- Presenting any simulated number as real.

## Approaches considered

- **A. Signed cookies + shared-password recruiter login in the current app
  (chosen).** No external services; fixes every data-safety bug now; swaps
  cleanly for Supabase Auth later because all checks go through one
  `lib/server/auth.ts` module.
- **B. Move to Supabase Auth now.** The real end state, but needs a Supabase
  project and keys we don't have, and a large data-layer rewrite.
- **C. NextAuth/Auth.js.** Adds a framework and a provider setup for what is
  currently a single shared recruiter credential.

## Builder's calls

- Signing uses HMAC-SHA256 with `SESSION_SECRET`; if unset, a random secret is
  generated once and stored at `data/.session-secret` (git-ignored).
- Middleware only checks cookie presence for page redirects; APIs verify the
  signature (Node runtime).
- Candidate dashboard shows the signed-in applicant's own record; the "Preview
  profile" switcher uses the bundled sample profiles, labelled as samples.
- Counterfactual checklist toggles are allowed for the record's owner session or
  a recruiter.
- Proxy-Blind remains off by default (existing behaviour).
