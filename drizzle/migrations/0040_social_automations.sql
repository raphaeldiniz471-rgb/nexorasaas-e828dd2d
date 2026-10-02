CREATE TABLE public.social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  platform text NOT NULL CHECK (platform IN ('tiktok','instagram','kwai')),
  handle text NOT NULL,
  status text NOT NULL DEFAULT 'pending_auth' CHECK (status IN ('connected','pending_auth','manual','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, platform, handle)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_accounts TO authenticated;
GRANT ALL ON public.social_accounts TO service_role;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own social accounts" ON public.social_accounts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.social_automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','draft')),
  account_ids uuid[] NOT NULL DEFAULT '{}',
  creative_ids uuid[] NOT NULL DEFAULT '{}',
  same_config boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('now','once','daily','weekly','days')),
  weekdays int[] NOT NULL DEFAULT '{}',
  times text[] NOT NULL DEFAULT '{19:30}',
  run_at timestamptz,
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  cursor int NOT NULL DEFAULT 0,
  next_run_at timestamptz,
  last_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_automations TO authenticated;
GRANT ALL ON public.social_automations TO service_role;
ALTER TABLE public.social_automations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own social automations" ON public.social_automations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX social_automations_due ON public.social_automations (next_run_at) WHERE status = 'active';

CREATE TABLE public.social_publish_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  automation_id uuid NOT NULL REFERENCES public.social_automations(id) ON DELETE CASCADE,
  account_id uuid,
  platform text NOT NULL,
  handle text,
  creative_id uuid,
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('published','failed','pending_manual','pending')),
  error text,
  external_url text,
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.social_publish_runs TO authenticated;
GRANT ALL ON public.social_publish_runs TO service_role;
ALTER TABLE public.social_publish_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own social runs read" ON public.social_publish_runs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own social runs confirm" ON public.social_publish_runs FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);