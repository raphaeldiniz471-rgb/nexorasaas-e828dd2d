CREATE TABLE public.jarvis_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  integration_id text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  secrets_sealed text,
  secret_masks jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'not_configured',
  last_test_at timestamptz,
  last_test_result text,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, integration_id)
);
GRANT ALL ON public.jarvis_integrations TO service_role;
ALTER TABLE public.jarvis_integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service only" ON public.jarvis_integrations FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.jarvis_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  integration_id text NOT NULL,
  action text NOT NULL,
  outcome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.jarvis_audit TO service_role;
ALTER TABLE public.jarvis_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service only" ON public.jarvis_audit FOR ALL TO service_role USING (true) WITH CHECK (true);