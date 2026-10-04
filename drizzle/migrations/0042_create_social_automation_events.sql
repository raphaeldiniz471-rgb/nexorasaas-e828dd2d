CREATE TABLE public.social_automation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  automation_id uuid NOT NULL REFERENCES public.social_automations(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('created', 'updated', 'activated', 'paused', 'execution_started', 'execution_completed', 'execution_failed', 'manual_confirmed')),
  platform text CHECK (platform IS NULL OR platform IN ('tiktok', 'instagram', 'kwai')),
  summary text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.social_automation_events TO authenticated;
GRANT ALL ON public.social_automation_events TO service_role;

ALTER TABLE public.social_automation_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own social automation events read"
ON public.social_automation_events
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "own social automation events insert"
ON public.social_automation_events
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.social_automations a
    WHERE a.id = automation_id AND a.user_id = auth.uid()
  )
);

CREATE INDEX social_automation_events_automation_created_idx
ON public.social_automation_events (automation_id, created_at DESC);

CREATE INDEX social_automation_events_user_created_idx
ON public.social_automation_events (user_id, created_at DESC);