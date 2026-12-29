-- CareerFlow AI — Acadex LMS Integration Schema (Supabase PostgreSQL + RLS)

CREATE TABLE IF NOT EXISTS public.lms_courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  instructor TEXT NOT NULL,
  category TEXT NOT NULL,
  track TEXT NOT NULL,
  duration TEXT NOT NULL,
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.80,
  description TEXT NOT NULL,
  modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  skills TEXT[] NOT NULL DEFAULT '{}'::text[],
  external_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lms_courses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read lms_courses" ON public.lms_courses;
CREATE POLICY "Public read lms_courses"
  ON public.lms_courses FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.lms_quizzes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  course_id TEXT REFERENCES public.lms_courses(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  duration_mins INTEGER NOT NULL DEFAULT 10,
  passing_score INTEGER NOT NULL DEFAULT 70,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lms_quizzes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated read lms_quizzes" ON public.lms_quizzes;
CREATE POLICY "Authenticated read lms_quizzes"
  ON public.lms_quizzes FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.lms_enrollments (
  session_id TEXT NOT NULL,
  course_id TEXT NOT NULL REFERENCES public.lms_courses(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  completed_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'dropped')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, course_id)
);

ALTER TABLE public.lms_enrollments ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.lms_quiz_attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  quiz_id TEXT NOT NULL REFERENCES public.lms_quizzes(id) ON DELETE CASCADE,
  score_pct INTEGER NOT NULL CHECK (score_pct BETWEEN 0 AND 100),
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_count INTEGER NOT NULL DEFAULT 1,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lms_quiz_attempts ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.lms_profiles (
  session_id TEXT PRIMARY KEY,
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  streak_days INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lms_profiles ENABLE ROW LEVEL SECURITY;
