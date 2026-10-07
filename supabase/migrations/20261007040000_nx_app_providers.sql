CREATE TABLE IF NOT EXISTS public.nx_app_providers (
  app_id text NOT NULL,
  owner_id uuid NOT NULL,
  capability text NOT NULL,
  provider text,
  secret_token text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, capability)
);
GRANT ALL ON public.nx_app_providers TO service_role;
ALTER TABLE public.nx_app_providers ENABLE ROW LEVEL SECURITY;
