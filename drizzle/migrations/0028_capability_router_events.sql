CREATE TABLE public.capability_router_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  surface text NOT NULL,
  current_module text NOT NULL,
  request_text text NOT NULL,
  intent text,
  capability_id text,
  recommended_module text,
  user_plan text,
  user_level text,
  decision text NOT NULL,
  confidence numeric,
  tool text,
  result text,
  error text,
  block_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.capability_router_events TO authenticated;
GRANT ALL ON public.capability_router_events TO service_role;
ALTER TABLE public.capability_router_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads router events" ON public.capability_router_events
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));
CREATE INDEX capability_router_events_created_idx ON public.capability_router_events (created_at DESC);
CREATE INDEX capability_router_events_decision_idx ON public.capability_router_events (decision, created_at DESC);

DROP POLICY IF EXISTS "hypotheses readable" ON public.nexora_brain_hypotheses;
DROP POLICY IF EXISTS "auth read internal_validations" ON public.nexora_brain_internal_validations;
DROP POLICY IF EXISTS "nokb_read_tools" ON public.capability_tools;