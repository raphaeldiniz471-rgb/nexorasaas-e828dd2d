
CREATE TABLE public.nexora_public_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  last4 text NOT NULL,
  plan text NOT NULL DEFAULT 'free',
  status text NOT NULL DEFAULT 'active',
  rate_limit_per_min integer NOT NULL DEFAULT 30,
  expires_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nexora_public_api_keys_user_idx ON public.nexora_public_api_keys(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_public_api_keys TO authenticated;
GRANT ALL ON public.nexora_public_api_keys TO service_role;
ALTER TABLE public.nexora_public_api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own api keys" ON public.nexora_public_api_keys
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER touch_nexora_public_api_keys BEFORE UPDATE ON public.nexora_public_api_keys
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.nexora_public_api_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL REFERENCES public.nexora_public_api_keys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  method text NOT NULL,
  status_code integer NOT NULL,
  credits_used integer NOT NULL DEFAULT 0,
  latency_ms integer,
  ip text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nexora_public_api_calls_key_idx ON public.nexora_public_api_calls(key_id, created_at DESC);
CREATE INDEX nexora_public_api_calls_user_idx ON public.nexora_public_api_calls(user_id, created_at DESC);
GRANT SELECT ON public.nexora_public_api_calls TO authenticated;
GRANT ALL ON public.nexora_public_api_calls TO service_role;
ALTER TABLE public.nexora_public_api_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own api calls read" ON public.nexora_public_api_calls
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
