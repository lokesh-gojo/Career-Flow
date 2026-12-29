-- CareerFlow AI — AI Task & Repo Grader + AI Video Monitor Runs

CREATE TABLE IF NOT EXISTS public.grading_runs (
  id TEXT PRIMARY KEY,
  applicant_id TEXT,
  role_track TEXT NOT NULL,
  github_url TEXT NOT NULL,
  commit_sha TEXT,
  live_demo_url TEXT,
  grading_engine TEXT NOT NULL,
  abstention_flag BOOLEAN NOT NULL DEFAULT FALSE,
  abstention_reason TEXT,
  overall_score INTEGER,
  band TEXT NOT NULL CHECK (band IN ('top_band', 'human_review', 'below_cutoff')),
  prompt_injection_detected BOOLEAN NOT NULL DEFAULT FALSE,
  prompt_injection_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  repo_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  video_monitor JSONB NOT NULL DEFAULT '{}'::jsonb,
  rubric_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.grading_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read grading_runs" ON public.grading_runs;
CREATE POLICY "Public read grading_runs"
  ON public.grading_runs
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE INDEX IF NOT EXISTS idx_grading_runs_applicant ON public.grading_runs (applicant_id, created_at DESC);
