CREATE TABLE IF NOT EXISTS public.nexora_quality_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  flow text NOT NULL,
  project_id uuid,
  score numeric NOT NULL DEFAULT 0,
  passed boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 1,
  duration_ms integer NOT NULL DEFAULT 0,
  issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_quality_logs TO authenticated;
GRANT ALL ON public.nexora_quality_logs TO service_role;
ALTER TABLE public.nexora_quality_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quality_logs_self_read" ON public.nexora_quality_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS nexora_quality_logs_user_flow_idx
  ON public.nexora_quality_logs(user_id, flow, created_at DESC);