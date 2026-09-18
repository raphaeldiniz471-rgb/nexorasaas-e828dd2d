CREATE TABLE public.financial_connect_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider text NOT NULL DEFAULT 'pluggy',
  state text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'created',
  connection_id uuid,
  provider_item_id text,
  institution_name text,
  error text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '45 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_connect_sessions TO authenticated;
GRANT ALL ON public.financial_connect_sessions TO service_role;

ALTER TABLE public.financial_connect_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fcs_own" ON public.financial_connect_sessions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_fcs_user_status ON public.financial_connect_sessions (user_id, status, created_at DESC);
CREATE INDEX idx_fcs_item ON public.financial_connect_sessions (provider, provider_item_id);

CREATE TRIGGER trg_fcs_touch
  BEFORE UPDATE ON public.financial_connect_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();