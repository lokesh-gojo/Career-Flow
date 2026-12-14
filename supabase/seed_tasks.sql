-- CareerFlow AI — Phase 1 Seed Script for 3 Starter Coding Task Templates
-- Safe to re-run (ON CONFLICT (slug) DO UPDATE).

INSERT INTO public.tasks (
  slug,
  title,
  track,
  estimated_hours,
  starter_repo_url,
  overview,
  tech_stack,
  deliverables,
  rubric_json,
  esco_skills,
  is_template
) VALUES
(
  'fullstack-intern-idempotent-ledger',
  'Build an Idempotent Expense & Ledger Reconciliation Micro-App',
  'Full-Stack Intern',
  '2–3 hours',
  'https://github.com/careerflow-ai/starter-fullstack-ledger',
  'Implement an atomic transaction endpoint with idempotency-key deduplication in PostgreSQL and a clean Next.js + TypeScript UI showing reconciled entries and accessible validation/error states.',
  '["Next.js App Router", "TypeScript", "Tailwind CSS", "PostgreSQL", "FastAPI / Node API"]'::jsonb,
  '["Public GitHub repo frozen at submission commit_sha with setup README", "PostgreSQL UNIQUE idempotency guard + atomic rollback integration test", "5–10 min walkthrough demonstrating live UI, retry test, and SQL EXPLAIN output"]'::jsonb,
  '{
    "rubric_version": "1.0",
    "scale_min": 0,
    "scale_max": 5,
    "criteria": [
      {"id": "fs-1", "name": "Transactional Integrity & Idempotency", "category": "Must-Have", "weight": 35, "description": "Atomic rollback on partial failures and deterministic idempotency keys under concurrent retries.", "evidence_target": "Transaction wrapper + concurrent retry test output"},
      {"id": "fs-2", "name": "SQL Schema & Query Indexing", "category": "Must-Have", "weight": 25, "description": "Normalized ledger schema with foreign keys and indexed reconciliation lookup.", "evidence_target": "Migration SQL + EXPLAIN output on screen"},
      {"id": "fs-3", "name": "Frontend State & Error UX", "category": "Must-Have", "weight": 25, "description": "Clean loading, empty, and validation error states with typed API contracts.", "evidence_target": "Live browser demo + failure state walkthrough"},
      {"id": "fs-4", "name": "Automated Tests & Documentation", "category": "Nice-to-Have", "weight": 15, "description": "Deterministic test coverage for rollback edge cases and reproducible README.", "evidence_target": "Passing pytest/vitest run in walkthrough"}
    ]
  }'::jsonb,
  '["TypeScript", "SQL database design", "RESTful APIs", "software testing", "user interface design"]'::jsonb,
  TRUE
),
(
  'python-ai-intern-grounded-rag-evaluator',
  'Build a Citation-Grounded Document Q&A & Abstention Evaluator',
  'Python / AI Intern',
  '2–3 hours',
  'https://github.com/careerflow-ai/starter-python-ai-eval',
  'Build a FastAPI service using hybrid retrieval (BM25 + pgvector cosine similarity) that answers questions strictly from source chunks with [doc:line] citations and explicitly outputs INSUFFICIENT_EVIDENCE when grounding fails.',
  '["Python 3.12", "FastAPI", "PostgreSQL + pgvector", "Pytest", "Structured JSON"]'::jsonb,
  '["Public GitHub repo with deterministic chunker, retriever, and FastAPI endpoint", "Pytest evaluation harness testing 5 answerable and 3 unanswerable (abstention) queries", "5–10 min walkthrough showing retrieval scores, prompt-injection defense, and abstention cases"]'::jsonb,
  '{
    "rubric_version": "1.0",
    "scale_min": 0,
    "scale_max": 5,
    "criteria": [
      {"id": "ai-1", "name": "Citation Grounding & Abstention Gate", "category": "Must-Have", "weight": 35, "description": "Every claim maps to retrieved chunk IDs and outputs INSUFFICIENT_EVIDENCE when threshold is unmet.", "evidence_target": "Live unanswerable query returning abstention JSON"},
      {"id": "ai-2", "name": "Hybrid Retrieval & Deduplication", "category": "Must-Have", "weight": 30, "description": "Combines lexical (BM25) and vector similarity with score normalization.", "evidence_target": "Retrieval module code + ranking test output"},
      {"id": "ai-3", "name": "Prompt-Injection Hardening & Schema Validation", "category": "Must-Have", "weight": 20, "description": "Treats ingested document text as untrusted data and enforces Pydantic output schemas.", "evidence_target": "Adversarial injection test passing in pytest"},
      {"id": "ai-4", "name": "Evaluation Harness & Cost/Latency Logging", "category": "Nice-to-Have", "weight": 15, "description": "Automated pytest gold-set runner reporting latency and token budget per query.", "evidence_target": "Pytest report + structured JSON logs"}
    ]
  }'::jsonb,
  '["Python programming", "natural language processing", "information retrieval", "API development", "software quality assurance"]'::jsonb,
  TRUE
),
(
  'data-analyst-funnel-fairness-audit',
  'Cohort Funnel Diagnostics & Four-Fifths Fairness Audit Notebook/App',
  'Data Analyst',
  '2–3 hours',
  'https://github.com/careerflow-ai/starter-data-analyst-audit',
  'Analyze a provided 5,000-row anonymized hiring funnel CSV using SQL + Python to identify stage drop-offs, compute EEOC four-fifths (0.80) adverse impact ratios across cohorts, and surface proxy bias drivers in an interactive report.',
  '["SQL (DuckDB / PostgreSQL)", "Python (Pandas)", "Recharts / Plotly", "Markdown Report"]'::jsonb,
  '["Public GitHub repo with reproducible SQL queries and analysis scripts", "Automated adverse impact table flagging any cohort < 0.80 with confidence intervals", "5–10 min walkthrough explaining data cleaning assumptions, SQL window queries, and recommendations"]'::jsonb,
  '{
    "rubric_version": "1.0",
    "scale_min": 0,
    "scale_max": 5,
    "criteria": [
      {"id": "da-1", "name": "SQL Funnel & Window Query Accuracy", "category": "Must-Have", "weight": 35, "description": "Correctly deduplicates applicants, handles missing timestamps, and computes stage conversion rates in SQL.", "evidence_target": "SQL query files + reconciled row counts"},
      {"id": "da-2", "name": "Four-Fifths (0.80) Adverse Impact Math", "category": "Must-Have", "weight": 30, "description": "Computes cohort pass rates relative to reference group and correctly flags ratios < 0.80.", "evidence_target": "Fairness audit table + threshold check script"},
      {"id": "da-3", "name": "Proxy Variable Root-Cause & Visualization", "category": "Must-Have", "weight": 20, "description": "Isolates which screening feature drives disparity and communicates clearly via charts.", "evidence_target": "Clear cohort chart + proxy correlation breakdown"},
      {"id": "da-4", "name": "Reproducibility & Actionable Recommendations", "category": "Nice-to-Have", "weight": 15, "description": "Single-command execution and concrete non-handwavy mitigation steps.", "evidence_target": "Clean README run command + concise executive summary"}
    ]
  }'::jsonb,
  '["SQL data analysis", "Python data processing", "statistical analysis", "data visualization", "data quality management"]'::jsonb,
  TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  track = EXCLUDED.track,
  estimated_hours = EXCLUDED.estimated_hours,
  starter_repo_url = EXCLUDED.starter_repo_url,
  overview = EXCLUDED.overview,
  tech_stack = EXCLUDED.tech_stack,
  deliverables = EXCLUDED.deliverables,
  rubric_json = EXCLUDED.rubric_json,
  esco_skills = EXCLUDED.esco_skills,
  is_template = EXCLUDED.is_template,
  updated_at = NOW();
