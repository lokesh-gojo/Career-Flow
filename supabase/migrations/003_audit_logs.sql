-- CareerFlow AI — Immutable Decision & DPDP Compliance Audit Trail
-- Required by EU AI Act Annex III (human oversight logging) & India DPDP Act 2023.

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('recruiter', 'candidate', 'system')),
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  rationale TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Recruiters read audit_logs" ON public.audit_logs;
CREATE POLICY "Recruiters read audit_logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (((auth.jwt() -> 'user_metadata'::text) ->> 'role'::text) = 'recruiter'::text);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs (target_id, created_at DESC);
