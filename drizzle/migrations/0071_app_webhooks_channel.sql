CREATE TABLE public.nx_app_webhooks (
  project_id uuid PRIMARY KEY,
  url text NOT NULL,
  secret text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_app_webhooks TO authenticated;
GRANT ALL ON public.nx_app_webhooks TO service_role;
ALTER TABLE public.nx_app_webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner manages webhook" ON public.nx_app_webhooks FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

CREATE TABLE public.nx_app_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  event text NOT NULL,
  status_code int,
  ok boolean NOT NULL DEFAULT false,
  ms int,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_app_webhook_deliveries_proj ON public.nx_app_webhook_deliveries (project_id, created_at DESC);
GRANT SELECT ON public.nx_app_webhook_deliveries TO authenticated;
GRANT ALL ON public.nx_app_webhook_deliveries TO service_role;
ALTER TABLE public.nx_app_webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads webhook deliveries" ON public.nx_app_webhook_deliveries FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));