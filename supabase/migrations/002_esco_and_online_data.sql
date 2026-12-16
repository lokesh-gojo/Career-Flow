-- CareerFlow AI — Live Supabase Online Data Tables & RLS Hardening
-- Adds ESCO skills taxonomy, cohort fairness metrics, and skill scarcity tables
-- alongside existing app tables, plus search_path hardening on public.set_updated_at.

ALTER FUNCTION public.set_updated_at() SET search_path = pg_catalog, public;

CREATE TABLE IF NOT EXISTS public.esco_skills (
  id TEXT PRIMARY KEY,
  uri TEXT NOT NULL UNIQUE,
  preferred_label TEXT NOT NULL,
  skill_type TEXT NOT NULL DEFAULT 'Skill',
  track TEXT NOT NULL,
  query_term TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT 'https://ec.europa.eu/esco/api',
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.esco_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read esco_skills" ON public.esco_skills;
CREATE POLICY "Public read esco_skills"
  ON public.esco_skills
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS public.fairness_cohorts (
  scenario TEXT NOT NULL CHECK (scenario IN ('compliant', 'drifting')),
  cohort TEXT NOT NULL,
  applicants INTEGER NOT NULL DEFAULT 0,
  pass_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  impact_ratio NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  status TEXT NOT NULL CHECK (status IN ('Pass', 'Warning', 'Violation')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (scenario, cohort)
);

ALTER TABLE public.fairness_cohorts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read fairness_cohorts" ON public.fairness_cohorts;
CREATE POLICY "Public read fairness_cohorts"
  ON public.fairness_cohorts
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS public.skill_scarcity (
  skill TEXT PRIMARY KEY,
  demand_index INTEGER NOT NULL DEFAULT 0,
  supply_index INTEGER NOT NULL DEFAULT 0,
  scarcity_ratio NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  source TEXT NOT NULL DEFAULT 'CareerFlow Market Telemetry',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.skill_scarcity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read skill_scarcity" ON public.skill_scarcity;
CREATE POLICY "Public read skill_scarcity"
  ON public.skill_scarcity
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE INDEX IF NOT EXISTS idx_esco_skills_track ON public.esco_skills (track, preferred_label);
CREATE INDEX IF NOT EXISTS idx_job_matches_verified ON public.job_matches (verification_status, last_verified DESC);
CREATE INDEX IF NOT EXISTS idx_candidates_band_decision ON public.candidates (band, recruiter_decision);
