CREATE TABLE IF NOT EXISTS public.ai_gateway_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  task_type text NOT NULL,
  provider text NOT NULL,
  model text NOT NULL,
  status text NOT NULL,
  latency_ms integer,
  attempt integer NOT NULL DEFAULT 1,
  error_code text,
  cost_credits integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_gateway_calls_user_idx ON public.ai_gateway_calls(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ai_gateway_calls_provider_idx ON public.ai_gateway_calls(provider, status, created_at DESC);
GRANT SELECT ON public.ai_gateway_calls TO authenticated;
GRANT ALL ON public.ai_gateway_calls TO service_role;
ALTER TABLE public.ai_gateway_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_read_own_calls" ON public.ai_gateway_calls
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));