-- lovable-cron-fallback-reviewed: automações do Assistente precisam executar mesmo com a página fechada; cinco minutos dá atraso máximo aceitável para lembretes sem depender do navegador.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS assistant_level text NOT NULL DEFAULT 'simple' CHECK (assistant_level IN ('simple','medium','plus'));

REVOKE UPDATE (assistant_level) ON TABLE public.profiles FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.assistant_study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  subject text,
  goal text,
  assistant_level text NOT NULL DEFAULT 'medium' CHECK (assistant_level IN ('simple','medium','plus')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','archived')),
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_study_plans TO authenticated;
GRANT ALL ON public.assistant_study_plans TO service_role;
ALTER TABLE public.assistant_study_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own assistant study plans" ON public.assistant_study_plans FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_assistant_study_plans_user ON public.assistant_study_plans(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.assistant_study_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  study_plan_id uuid NOT NULL REFERENCES public.assistant_study_plans(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'lesson' CHECK (kind IN ('lesson','exercise','review','assessment','material')),
  title text NOT NULL,
  content text NOT NULL DEFAULT '',
  scheduled_at timestamptz,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','skipped')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_study_items TO authenticated;
GRANT ALL ON public.assistant_study_items TO service_role;
ALTER TABLE public.assistant_study_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own assistant study items" ON public.assistant_study_items FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_assistant_study_items_plan ON public.assistant_study_items(study_plan_id, scheduled_at, created_at);
CREATE INDEX IF NOT EXISTS idx_assistant_study_items_user ON public.assistant_study_items(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.assistant_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  conversation_id uuid REFERENCES public.assistant_conversations(id) ON DELETE SET NULL,
  study_plan_id uuid REFERENCES public.assistant_study_plans(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'pdf' CHECK (kind IN ('pdf','document','summary','study_material')),
  title text NOT NULL,
  filename text NOT NULL,
  mime_type text NOT NULL DEFAULT 'application/pdf',
  content_text text NOT NULL DEFAULT '',
  content_base64 text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_artifacts TO authenticated;
GRANT ALL ON public.assistant_artifacts TO service_role;
ALTER TABLE public.assistant_artifacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own assistant artifacts" ON public.assistant_artifacts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_assistant_artifacts_user ON public.assistant_artifacts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assistant_artifacts_conversation ON public.assistant_artifacts(conversation_id, created_at DESC);

ALTER TABLE public.assistant_automations
  ADD COLUMN IF NOT EXISTS required_level text NOT NULL DEFAULT 'medium' CHECK (required_level IN ('medium','plus')),
  ADD COLUMN IF NOT EXISTS automation_kind text NOT NULL DEFAULT 'simple' CHECK (automation_kind IN ('simple','complex')),
  ADD COLUMN IF NOT EXISTS workflow_def jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS study_plan_id uuid REFERENCES public.assistant_study_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  ADD COLUMN IF NOT EXISTS retry_delay_minutes integer NOT NULL DEFAULT 15 CHECK (retry_delay_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS processing_status text NOT NULL DEFAULT 'idle' CHECK (processing_status IN ('idle','running','retry','succeeded','error','skipped')),
  ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE INDEX IF NOT EXISTS idx_assistant_automations_due_unlocked ON public.assistant_automations(next_run_at, locked_until) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_assistant_automations_study_plan ON public.assistant_automations(study_plan_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_assistant_automations_user_idempotency ON public.assistant_automations(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

ALTER TABLE public.assistant_automation_runs
  ADD COLUMN IF NOT EXISTS attempt integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS started_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS output_json jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.assistant_claim_due_automations(_limit integer DEFAULT 20)
RETURNS SETOF public.assistant_automations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.assistant_automations a
  SET locked_until = now() + interval '4 minutes',
      processing_status = 'running',
      updated_at = now()
  WHERE a.id IN (
    SELECT id
    FROM public.assistant_automations
    WHERE status = 'active'
      AND next_run_at IS NOT NULL
      AND next_run_at <= now()
      AND (locked_until IS NULL OR locked_until < now())
    ORDER BY next_run_at ASC
    LIMIT LEAST(GREATEST(COALESCE(_limit, 20), 1), 50)
    FOR UPDATE SKIP LOCKED
  )
  RETURNING a.*;
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_claim_due_automations(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_claim_due_automations(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.assistant_effective_level(_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  selected_level text;
  effective_plan text;
BEGIN
  SELECT assistant_level INTO selected_level FROM public.profiles WHERE id = _user_id;
  selected_level := COALESCE(selected_level, 'simple');
  SELECT public.nexora_effective_plan(_user_id) INTO effective_plan;
  IF selected_level = 'plus' AND effective_plan <> 'pro_plus' AND NOT public.nexora_is_unlimited(_user_id) THEN
    RETURN CASE WHEN effective_plan = 'pro' THEN 'medium' ELSE 'simple' END;
  END IF;
  IF selected_level = 'medium' AND effective_plan NOT IN ('pro','pro_plus') AND NOT public.nexora_is_unlimited(_user_id) THEN
    RETURN 'simple';
  END IF;
  RETURN selected_level;
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_effective_level(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_effective_level(uuid) TO authenticated, service_role;

CREATE TRIGGER trg_assistant_study_plans_touch BEFORE UPDATE ON public.assistant_study_plans
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_assistant_study_items_touch BEFORE UPDATE ON public.assistant_study_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nexora-assistant-automations-5min') THEN
    PERFORM cron.schedule(
      'nexora-assistant-automations-5min',
      '*/5 * * * *',
      $cron$
      SELECT net.http_post(
        url := 'https://project--31781e74-18e6-46dc-abdd-af8d71c7f9ce.lovable.app/api/public/hooks/assistant-automations',
        headers := '{"Content-Type":"application/json","apikey":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vcmxwdGp1bXpucW9zeXV0aG54Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3NjE0ODUsImV4cCI6MjA5NTMzNzQ4NX0.leDVPsQZp8KIrEENjMmZ2HwjmOQ1oB-fjCXnczQmMdk"}'::jsonb,
        body := '{}'::jsonb
      );
      $cron$
    );
  END IF;
END $$;