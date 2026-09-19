CREATE TABLE public.assistant_quality_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  intent TEXT NOT NULL,
  required_data TEXT[] NOT NULL DEFAULT '{}',
  sources_used TEXT[] NOT NULL DEFAULT '{}',
  fact_count INTEGER NOT NULL DEFAULT 0,
  missing_data TEXT[] NOT NULL DEFAULT '{}',
  inherited_context TEXT[] NOT NULL DEFAULT '{}',
  blocked BOOLEAN NOT NULL DEFAULT false,
  block_reasons TEXT[] NOT NULL DEFAULT '{}',
  regenerated BOOLEAN NOT NULL DEFAULT false,
  clarification_asked BOOLEAN NOT NULL DEFAULT false,
  user_correction BOOLEAN NOT NULL DEFAULT false,
  answer_strategy TEXT NOT NULL DEFAULT 'model',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX assistant_quality_events_user_idx ON public.assistant_quality_events (user_id, created_at DESC);
CREATE INDEX assistant_quality_events_intent_idx ON public.assistant_quality_events (intent, created_at DESC);

GRANT SELECT ON public.assistant_quality_events TO authenticated;
GRANT ALL ON public.assistant_quality_events TO service_role;

ALTER TABLE public.assistant_quality_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own assistant quality events" ON public.assistant_quality_events
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);