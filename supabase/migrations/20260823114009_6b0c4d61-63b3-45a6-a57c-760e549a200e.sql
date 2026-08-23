ALTER TABLE public.custom_domains
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'custom',
  ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verification_token TEXT NOT NULL DEFAULT ('nexora-' || replace(gen_random_uuid()::text,'-','')),
  ADD COLUMN IF NOT EXISTS ssl_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS redirect_to TEXT,
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS health JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_custom_domains_project ON public.custom_domains(project_id);

CREATE TABLE IF NOT EXISTS public.project_domain_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  domain_id UUID REFERENCES public.custom_domains(id) ON DELETE CASCADE,
  project_id UUID,
  domain TEXT NOT NULL,
  event TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'info',
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.project_domain_events TO authenticated;
GRANT ALL ON public.project_domain_events TO service_role;
ALTER TABLE public.project_domain_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own domain events read" ON public.project_domain_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own domain events write" ON public.project_domain_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_domain_events_user ON public.project_domain_events(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.project_test_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  feature TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  version_tested TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_test_runs TO authenticated;
GRANT ALL ON public.project_test_runs TO service_role;
ALTER TABLE public.project_test_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own test runs" ON public.project_test_runs FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_test_runs_project ON public.project_test_runs(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.project_quality_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  decision TEXT NOT NULL DEFAULT 'PENDING',
  dimensions JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  version_tested TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_quality_reports TO authenticated;
GRANT ALL ON public.project_quality_reports TO service_role;
ALTER TABLE public.project_quality_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own quality reports" ON public.project_quality_reports FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_quality_reports_project ON public.project_quality_reports(project_id, created_at DESC);