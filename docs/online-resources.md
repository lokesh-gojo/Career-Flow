# CareerFlow AI — Collected Online Resources & Live API Integrations

This document records the live, open, zero-scraping external APIs and regulatory standards integrated into or referenced by CareerFlow AI.

---

## 1. Live Public APIs Integrated in This Project

| Integration | Endpoint / Base URL | Purpose in Codebase |
| :--- | :--- | :--- |
| **Remotive Public Jobs API** | `https://remotive.com/api/remote-jobs?category=software-dev` | Live remote engineering/AI job ingestion without scraping (`lib/server/live-jobs.ts`, `POST /api/matches/sync`) |
| **Arbeitnow Public Job Board API** | `https://www.arbeitnow.com/api/job-board-api` | Live hybrid/remote tech job ingestion, deduplicated and scored (`lib/server/live-jobs.ts`, `POST /api/matches/sync`) |
| **European Commission ESCO Web Services API** | `https://ec.europa.eu/esco/api/search?type=skill&language=en` | Live canonical ESCO skill URI lookup (`http://data.europa.eu/esco/skill/...`) via `GET /api/skills/esco` |
| **GitHub REST API** | `https://api.github.com/repos/{owner}/{repo}` + `/commits/{branch}` | Public repository verification & `commit_sha` freeze in `lib/server/github.ts` (`POST /api/submissions/verify`) |

---

## 2. Regulatory & Compliance Milestones (Online Verified)

| Framework | Key Provision | Effective / Enforcement Date | Codebase Enforcement |
| :--- | :--- | :--- | :--- |
| **EU AI Act (Reg. 2024/1689) Art. 5** | Prohibition on workplace/hiring emotion recognition & biometric categorization | Active since **Feb 2025** | Zero facial emotion, gaze, or vocal-stress scoring anywhere in codebase |
| **EU AI Act Art. 50** | Mandatory AI interaction & content transparency notice | Active since **Aug 2, 2026** | Mandatory Step 1 AI transparency consent gate (`/apply`) |
| **EU AI Act Annex III (Employment)** | High-risk AI systems: risk logs, human oversight, data governance | **Dec 2, 2027** (Digital Omnibus timeline) | Explicit `INSUFFICIENT_EVIDENCE` abstention + mandatory 10+ char override rationale + `0.80` adverse impact monitor |
| **India DPDP Act, 2023 & Rules** | Consent Manager framework (`Nov 13, 2026`); Data Fiduciary notice, erasure & breach rules | **May 13, 2027** | Specific notice consent at `/apply`, 90-day video auto-purge commitment, and candidate **Withdraw & Delete Data** (`DELETE /api/progress`) |
