-- CareerFlow AI — Phase 1 Supabase PostgreSQL Schema, pgvector & RLS Migration
-- Tables: organizations, users, jobs, tasks, applications, submissions,
--         grading_runs, interview_responses, jobs_market, fairness_audits

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================================
-- 1. ORGANIZATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'startup', 'campus', 'enterprise')),
  razorpay_customer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. USERS (linked to auth.users in Supabase)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  role TEXT NOT NULL DEFAULT 'candidate' CHECK (role IN ('candidate', 'recruiter', 'org_admin')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  github_username TEXT,
  college TEXT,
  resume_gap_note TEXT,
  cohort_tag TEXT, -- Optional opt-in demographic cohort for 0.80 adverse impact audits only
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. TASKS (Starter Coding Task Templates & Fair 0-5 JSON Rubrics)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  track TEXT NOT NULL,
  estimated_hours TEXT NOT NULL,
  starter_repo_url TEXT NOT NULL,
  overview TEXT NOT NULL,
  tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  rubric_json JSONB NOT NULL,
  esco_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_template BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. JOBS (Published Hiring Drives & LMS Cohorts)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  mode TEXT NOT NULL,
  location TEXT NOT NULL,
  track TEXT NOT NULL,
  deadline_iso TIMESTAMPTZ NOT NULL,
  proxy_blind_default BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. APPLICATIONS (Step 1 Intake & Mandatory DPDP 2023 AI Consent)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id TEXT NOT NULL UNIQUE, -- Human-readable ID e.g. APP-2026-104
  blind_label TEXT NOT NULL,          -- Masked label e.g. Candidate #A104
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  candidate_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role_track TEXT NOT NULL,
  github_url TEXT NOT NULL,
  motivation TEXT NOT NULL,
  resume_storage_path TEXT,
  extracted_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  dpdp_consent_accepted BOOLEAN NOT NULL CHECK (dpdp_consent_accepted = TRUE),
  ai_disclosure_version TEXT NOT NULL DEFAULT '2026-12-v1',
  consent_accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_step INTEGER NOT NULL DEFAULT 1 CHECK (current_step BETWEEN 1 AND 4),
  recruiter_decision TEXT NOT NULL DEFAULT 'pending' CHECK (recruiter_decision IN ('pending', 'shortlisted', 'more_evidence', 'rejected')),
  override_note TEXT,
  decided_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, candidate_user_id)
);

-- ============================================================================
-- 6. SUBMISSIONS (Step 3 Commit-Frozen Repos, Live URLs & Video Storage)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  repo_url TEXT NOT NULL,
  commit_sha TEXT NOT NULL CHECK (char_length(commit_sha) = 40),
  live_deploy_url TEXT,
  video_storage_path TEXT NOT NULL,
  video_duration_sec INTEGER NOT NULL CHECK (video_duration_sec > 0),
  video_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
  ast_embedding vector(1536),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submissions_ast_embedding
  ON public.submissions USING hnsw (ast_embedding vector_cosine_ops);

-- ============================================================================
-- 7. GRADING RUNS (AI Repo + Playwright + 60s Cited STAR Brief + Abstention)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.grading_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'COMPLETED', 'INSUFFICIENT_EVIDENCE', 'FAILED')),
  band TEXT CHECK (band IN ('top_band', 'human_review', 'below_cutoff')),
  abstention_flag BOOLEAN NOT NULL DEFAULT FALSE,
  abstention_reason TEXT,
  evidence_score NUMERIC(5,2) CHECK (evidence_score IS NULL OR (evidence_score >= 0 AND evidence_score <= 100)),
  calibration_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  repo_signals_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  personal_action_signal_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  risk_signals_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  star_brief JSONB NOT NULL DEFAULT '{}'::jsonb,
  timestamps JSONB NOT NULL DEFAULT '[]'::jsonb,
  counterfactuals JSONB NOT NULL DEFAULT '[]'::jsonb,
  token_cost_inr NUMERIC(8,2) NOT NULL DEFAULT 0,
  langfuse_trace_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- ============================================================================
-- 8. INTERVIEW RESPONSES (Step 4 Adaptive 3-Turn LangGraph Probing)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.interview_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL CHECK (turn_number BETWEEN 1 AND 3),
  question_text TEXT NOT NULL,
  timestamp_ref TEXT NOT NULL,
  code_citation TEXT,
  context_gap TEXT NOT NULL,
  answer_mode TEXT NOT NULL CHECK (answer_mode IN ('video', 'audio', 'text')),
  storage_path TEXT,
  transcript_or_note TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  verified_ownership BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (application_id, turn_number)
);

-- ============================================================================
-- 9. JOBS MARKET (CareerFlow Multi-Source Discovery & Hybrid Matching)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.jobs_market (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_dedup_hash TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL,
  mode TEXT NOT NULL,
  salary_range TEXT,
  source_provider TEXT NOT NULL, -- e.g. 'adzuna', 'gemini_grounding', 'official_careers'
  verification_status TEXT NOT NULL DEFAULT 'Retrieved' CHECK (verification_status IN ('Verified Official', 'Retrieved')),
  source_url TEXT NOT NULL,
  required_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  esco_normalized_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  description_embedding vector(1536),
  last_verified TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_market_embedding
  ON public.jobs_market USING hnsw (description_embedding vector_cosine_ops);

-- ============================================================================
-- 10. FAIRNESS AUDITS (EEOC 0.80 Adverse Impact & Override Compliance Log)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.fairness_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
  audit_type TEXT NOT NULL CHECK (audit_type IN ('four_fifths_snapshot', 'rubric_bias_scan', 'human_override')),
  cohorts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  excluded_proxies JSONB NOT NULL DEFAULT '["college_prestige", "employment_gaps", "zip_code"]'::jsonb,
  min_impact_ratio NUMERIC(4,3),
  is_compliant BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) HELPERS & POLICIES
-- ============================================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs_market ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fairness_audits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.users WHERE id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.current_user_org_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT organization_id FROM public.users WHERE id = (select auth.uid());
$$;

-- Users: self read/update; org recruiters can read applicants in their org's jobs
CREATE POLICY users_self_select ON public.users
  FOR SELECT USING (id = (select auth.uid()));

CREATE POLICY users_self_update ON public.users
  FOR UPDATE USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

-- Organizations: members read own org
CREATE POLICY orgs_member_select ON public.organizations
  FOR SELECT USING (id = public.current_user_org_id());

-- Tasks: templates & open job tasks are publicly readable; org recruiters manage their own
CREATE POLICY tasks_public_read ON public.tasks
  FOR SELECT USING (is_template = TRUE OR organization_id = public.current_user_org_id());

CREATE POLICY tasks_org_write ON public.tasks
  FOR ALL USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND organization_id = public.current_user_org_id()
  );

-- Jobs: open jobs are publicly readable for SSR landing pages
CREATE POLICY jobs_open_read ON public.jobs
  FOR SELECT USING (status = 'open' OR organization_id = public.current_user_org_id());

CREATE POLICY jobs_org_write ON public.jobs
  FOR ALL USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND organization_id = public.current_user_org_id()
  );

-- Applications: candidate reads/inserts own; org recruiters read/decide on their org's jobs
CREATE POLICY applications_candidate_select ON public.applications
  FOR SELECT USING (candidate_user_id = auth.uid());

CREATE POLICY applications_candidate_insert ON public.applications
  FOR INSERT WITH CHECK (
    candidate_user_id = auth.uid()
    AND dpdp_consent_accepted = TRUE
  );

CREATE POLICY applications_recruiter_select ON public.applications
  FOR SELECT USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = applications.job_id
        AND j.organization_id = public.current_user_org_id()
    )
  );

CREATE POLICY applications_recruiter_update ON public.applications
  FOR UPDATE USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = applications.job_id
        AND j.organization_id = public.current_user_org_id()
    )
  );

-- Submissions: candidate owns; org recruiters read
CREATE POLICY submissions_candidate_rw ON public.submissions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = submissions.application_id
        AND a.candidate_user_id = auth.uid()
    )
  );

CREATE POLICY submissions_recruiter_read ON public.submissions
  FOR SELECT USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = submissions.application_id
        AND j.organization_id = public.current_user_org_id()
    )
  );

-- Grading runs: candidate reads counterfactuals/brief; org recruiters read
CREATE POLICY grading_runs_candidate_read ON public.grading_runs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.applications a ON a.id = s.application_id
      WHERE s.id = grading_runs.submission_id
        AND a.candidate_user_id = auth.uid()
    )
  );

CREATE POLICY grading_runs_recruiter_read ON public.grading_runs
  FOR SELECT USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.applications a ON a.id = s.application_id
      JOIN public.jobs j ON j.id = a.job_id
      WHERE s.id = grading_runs.submission_id
        AND j.organization_id = public.current_user_org_id()
    )
  );

-- Interview responses: candidate writes/reads own; org recruiters read
CREATE POLICY interview_candidate_rw ON public.interview_responses
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = interview_responses.application_id
        AND a.candidate_user_id = auth.uid()
    )
  );

CREATE POLICY interview_recruiter_read ON public.interview_responses
  FOR SELECT USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = interview_responses.application_id
        AND j.organization_id = public.current_user_org_id()
    )
  );

-- Jobs market: authenticated candidates & recruiters can read active listings
CREATE POLICY jobs_market_auth_read ON public.jobs_market
  FOR SELECT TO authenticated USING (is_active = TRUE);

-- Fairness audits: org recruiters/admins only
CREATE POLICY fairness_audits_org_rw ON public.fairness_audits
  FOR ALL USING (
    public.current_user_role() IN ('recruiter', 'org_admin')
    AND organization_id = public.current_user_org_id()
  );
