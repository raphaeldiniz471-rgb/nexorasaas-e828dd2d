CREATE TABLE public.edu_learner_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  target_key text NOT NULL,
  target_label text NOT NULL,
  category text NOT NULL DEFAULT 'geral',
  journey_id uuid REFERENCES public.edu_journeys(id) ON DELETE SET NULL,
  goal text,
  target_course text,
  experience text,
  declared_level text,
  availability jsonb NOT NULL DEFAULT '{}'::jsonb,
  minutes_per_day integer,
  deadline date,
  no_deadline boolean NOT NULL DEFAULT false,
  difficulties jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  field_sources jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_key)
);
GRANT SELECT ON public.edu_learner_profiles TO authenticated;
GRANT ALL ON public.edu_learner_profiles TO service_role;
ALTER TABLE public.edu_learner_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "edu_profiles_owner_read" ON public.edu_learner_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.edu_dialog_state (
  user_id uuid PRIMARY KEY,
  active_target_key text,
  pending_slot text,
  queue jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_intent text,
  last_topic text,
  explain_depth integer NOT NULL DEFAULT 0,
  difficulty_pref text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.edu_dialog_state TO authenticated;
GRANT ALL ON public.edu_dialog_state TO service_role;
ALTER TABLE public.edu_dialog_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "edu_dialog_owner_read" ON public.edu_dialog_state FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.edu_intent_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  message text NOT NULL,
  intents jsonb NOT NULL DEFAULT '[]'::jsonb,
  entities jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  action text,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX edu_intent_events_user_idx ON public.edu_intent_events (user_id, created_at DESC);
GRANT SELECT ON public.edu_intent_events TO authenticated;
GRANT ALL ON public.edu_intent_events TO service_role;
ALTER TABLE public.edu_intent_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "edu_intent_events_owner_read" ON public.edu_intent_events FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "nbic_read_auth" ON public.nexora_brain_improvement_cycles;
DROP POLICY IF EXISTS "nokb_read_rules" ON public.capability_rules;
DROP POLICY IF EXISTS "brain_debates_read_auth" ON public.nexora_brain_debates;