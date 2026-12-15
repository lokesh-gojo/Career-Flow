# QA report — Phase 0 hardening

## Automated tests (Vitest)
79 of 79 passed across 9 files. Full list: `unit-and-api-tests.txt`.
Run them yourself with `npm test`.

## Browser checks (Playwright, production build)
22 of 22 passed. Script: `browser-checks.js` (needs the app running on port 3100
with `RECRUITER_PASSWORD=recruiter-demo`).

- Two candidates apply at the same time and each sees only their own data
- Each gets a unique applicant ID; candidates cannot list other candidates (401)
- Submit page labels the verification checks "Simulated (demo)"
- Recruiter pages redirect to sign-in; a wrong password shows an error
- Recruiter sees new applicants; Proxy-Blind refetches data with names removed
- Candidate review and fairness pages show demo-data notices
- Sign-out revokes access (401)
- No page errors; no sideways scrolling on mobile (390 px)

## Screenshots
See `screenshots/`.

## Still simulated (Phase 1)
Verification checks, AI scoring, video timestamps, fairness data, job matches
and credential hashes. All are labelled on screen and listed in the main README.
