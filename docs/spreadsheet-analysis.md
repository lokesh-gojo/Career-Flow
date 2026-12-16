# CareerFlow AI — Full Google Spreadsheet Analysis & Implementation Map

**Source Workbook:** `19ls89F02kv619T18HtxQLBuiWoKDq6i-6caqgNHB6gg` (6 Sheets)  
**Analyzed:** 2026-12-16

---

## 1. Executive Summary of the 6 Sheets

| Sheet | Core Focus | Key Numbers & Gates |
| :--- | :--- | :--- |
| **1. What Product Really Needs** | 17 capabilities across 4 priority tiers | 5 Core MVP Must-Haves, 4 High-Impact Moats, 4 Enterprise & Scale, 4 Do-Not-Build Traps |
| **2. End-to-End Build Phases** | 16-week roadmap (Phases 0–4) | Week 6 `<2m` Brief, Week 10 Anti-Cheat & Jobs, Week 14 Zero Biometrics, `>= 60%` screening time reduction |
| **3. Technical Stack** | 10-layer 2026 production architecture | Next.js App Router, FastAPI, Celery/Arq + Redis, Supabase PG + `pgvector`, Gemini Flash/Pro, LangGraph (max 3 turns), FFmpeg/Whisper/Presidio/MediaPipe, Adzuna + Search Grounding + ESCO, 90d video purge |
| **4. End-to-End Workflow** | 10 operational steps | Weighted STAR (`20%` Situation/Task, `60%` Personal Action `"I"` vs `"we"`, `20%` Result), Abstention (`#13`), Proxy-free 3-band routing, CareerFlow flywheel |
| **5. Data & Efficacy Analysis** | 6 dataset categories & quality KPIs | `13,000+` ESCO skills (`>= 92%` normalization), `>= 90%` timestamp precision, `>= 95%` PII recall, `< 2%` job duplicates, `>= 0.80` adverse impact, `< 15%` human override rate |
| **6. Vizuara Competitor Analysis** | Benchmark vs. `hiring.vizuara.ai`, Intern Track, and `ArcEval` | 8 Evaluation Dimensions (`0–10`), ephemeral sandboxes, SaaS pricing (`$149–$499/mo`), and our LMS + 60s Brief + Counterfactual + CareerFlow + Fairness differentiators |

---

## 2. Capability Matrix & Codebase Coverage

### Tier 1 — Core MVP Must-Haves (Phase 1)
1. **Fair Rubric Builder (`#4`)**: Implemented in `/recruiter/rubric-builder` + `/api/rubric/generate` with domain-aware criterion generation (`0–5` anchors) and whole-word bias/proxy detection.
2. **Practical Task + Screen-Recording Story Capture**: Implemented across `/apply`, `/task` (multi-track task templates with ESCO skills), and `/submit`.
3. **STAR Narrative Extraction & 60s Cited Brief (`#1`)**: Implemented in `/recruiter/candidates/[id]` with split-screen `CitedVideoPlayer`, `20% / 60% / 20%` STAR blocks, and `[MM:SS]` timestamp jump pills (labeled `Simulated (demo)` until Gemini/Whisper workers are attached).
4. **Abstention & Human Escalation (`#13`)**: Implemented server-side in `deriveProgress` & `buildCandidateRecordFromProgress` — thin or incomplete Step 4 submissions route to `human_review` (`abstention_flag: true`, `evidence_score: null`).
5. **EU AI Act Article 50 Transparency Notice & Human-in-the-Loop**: Enforced at `/apply` (`ai_consent_accepted` + DPDP Act 2023 + 90-day raw video purge notice) and mandatory 10+ char justification note when overriding AI bands (`PATCH /api/candidates/[id]/decision`).

### Tier 2 — High-Impact Moats (Phase 2)
6. **Two-Way Adaptive AI Follow-Up Probing (`#5`)**: Implemented in `/interview` (3-turn cap, Video / Audio / Text Accessibility Fallback).
7. **Actionable Counterfactual Feedback (`#2`)**: Implemented in `/candidate/dashboard` + `PATCH /api/candidates/[id]/counterfactuals/[cfId]`.
8. **Cross-Submission Code & Text Plagiarism Check (`#8`)**: Schema ready in `supabase/migrations/001_initial_schema.sql` (`submissions.ast_embedding vector(1536)` + HNSW index); UI Risk Panel displays similarity (`Simulated (demo)` locally).
9. **CareerFlow Multi-Source Job Matching & Adjacent Roles (`#3`)**: Implemented in `/candidate/dashboard` + `/api/matches` using `0.50 Semantic + 0.30 Skill + 0.10 Preference + 0.10 Freshness`.

### Tier 3 — Enterprise & Scale (Phase 3)
10. **Continuous Shortlist Fairness Audit & Proxy Removal (`#10`, `#11`)**: Implemented in `/recruiter/fairness` (`0.80` threshold monitor + cohort table + proxy toggles) and server-side `?blind=true` redaction (`lib/server/redact.ts`).
11. **Automated Video PII Redaction (`#9`)**: UI shield badge + planned FFmpeg/Presidio/MediaPipe worker in Phase 3.
12. **Multimodal Authenticity Risk Signals (`#7`)**: Risk panel in `/recruiter/candidates/[id]` (never auto-rejects; human review only).
13. **Emerging Skill Taxonomy Discovery & Demand Radar (`#6`, `#12`)**: Implemented in `/recruiter/fairness` with approve/dismiss persistence in SQLite.

### Tier 4 — Non-Negotiable Do-Not-Build Guardrails
- **Never build**: Facial emotion / eye-contact / vocal-stress scoring (EU AI Act Art. 5 banned).
- **Never build**: Training custom resume classifiers on old Kaggle CSVs.
- **Never build**: Unauthorized scraping of LinkedIn / Naukri (use Adzuna + Gemini Search Grounding + official career pages).
- **Defer**: Dedicated standalone vector DB in Week 1 (`PostgreSQL + pgvector` handles up to millions of vectors).

---

## 3. Vizuara (`ArcEval`) 8-Dimension Benchmark & Our Differentiation
From Sheet 6 (`Vizuara Competitor Analysis`), commercial engineering evals score candidates (`0–10`) on 8 dimensions:
1. `Problem Decomposition`
2. `First Principles`
3. `Creativity & Innovation`
4. `Iteration Quality`
5. `Debugging Approach`
6. `Architecture Thinking`
7. `Communication Clarity`
8. `Efficiency`

**CareerFlow AI Enhancements Added from This Analysis:**
- Multi-track task library (`Full-Stack AI`, `Full-Stack Intern`, `Python / AI Intern`, `Data Analyst`) with ESCO-normalized skills on `/task` and `/apply`.
- Domain-aware JD-to-Fair-Rubric generation in `analyzeJdForFairRubric`.
- 8-Dimension Engineering Scorecard (`0–10`) on `/recruiter/candidates/[id]` and side-by-side **Compare Candidates** view on `/recruiter/dashboard`.
- Candidate **Withdraw Application & Delete My Data** (`DELETE /api/progress`) on `/candidate/dashboard` (DPDP Act 2023 compliance).
- **Launch Readiness & Efficacy Gates** monitor on `/recruiter/fairness`.
