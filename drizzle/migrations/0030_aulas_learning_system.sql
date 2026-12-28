-- Planos: amplia edu_journeys
ALTER TABLE public.edu_journeys
  ADD COLUMN IF NOT EXISTS plan_status text NOT NULL DEFAULT 'ativo',
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS end_date date,
  ADD COLUMN IF NOT EXISTS duration_days integer,
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS description text;

-- Aulas: progresso/retomada
ALTER TABLE public.edu_lessons
  ADD COLUMN IF NOT EXISTS progress_pct numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS drafts jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS video_position numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS size text NOT NULL DEFAULT 'media',
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz;

-- Correção inteligente
ALTER TABLE public.edu_answers
  ADD COLUMN IF NOT EXISTS verdict text,
  ADD COLUMN IF NOT EXISTS score4 numeric,
  ADD COLUMN IF NOT EXISTS confidence numeric,
  ADD COLUMN IF NOT EXISTS needs_review boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS criteria_scores jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS graded_at timestamptz;

ALTER TABLE public.edu_videos
  ADD COLUMN IF NOT EXISTS lesson_id uuid,
  ADD COLUMN IF NOT EXISTS relevance numeric;

-- Sessões
CREATE TABLE public.edu_lesson_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lesson_id uuid NOT NULL REFERENCES public.edu_lessons(id) ON DELETE CASCADE,
  journey_id uuid REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_beat_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  active_seconds integer NOT NULL DEFAULT 0,
  pauses integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active'
);
GRANT SELECT ON public.edu_lesson_sessions TO authenticated;
GRANT ALL ON public.edu_lesson_sessions TO service_role;
ALTER TABLE public.edu_lesson_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sessions read" ON public.edu_lesson_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX edu_lesson_sessions_user_idx ON public.edu_lesson_sessions(user_id, started_at DESC);

-- Progresso de vídeo
CREATE TABLE public.edu_video_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  video_id uuid NOT NULL REFERENCES public.edu_videos(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES public.edu_lessons(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'found',
  percent numeric NOT NULL DEFAULT 0,
  position_seconds numeric NOT NULL DEFAULT 0,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, video_id)
);
GRANT SELECT ON public.edu_video_progress TO authenticated;
GRANT ALL ON public.edu_video_progress TO service_role;
ALTER TABLE public.edu_video_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own video progress read" ON public.edu_video_progress FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Revisões
CREATE TABLE public.edu_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  node_id uuid,
  title text NOT NULL,
  reason text,
  summary text,
  due_date date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'pending',
  attempt_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.edu_reviews TO authenticated;
GRANT ALL ON public.edu_reviews TO service_role;
ALTER TABLE public.edu_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reviews read" ON public.edu_reviews FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX edu_reviews_user_idx ON public.edu_reviews(user_id, status, due_date);

-- Dificuldades
CREATE TABLE public.edu_difficulties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  node_id uuid,
  topic text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  severity numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open',
  detected_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  UNIQUE (journey_id, node_id)
);
GRANT SELECT ON public.edu_difficulties TO authenticated;
GRANT ALL ON public.edu_difficulties TO service_role;
ALTER TABLE public.edu_difficulties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own difficulties read" ON public.edu_difficulties FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS edu_plan_items_user_day_idx ON public.edu_plan_items(user_id, day, status);
CREATE INDEX IF NOT EXISTS edu_events_user_idx ON public.edu_events(user_id, created_at DESC);

ALTER PUBLICATION supabase_realtime ADD TABLE public.edu_lessons, public.edu_journeys, public.edu_plan_items, public.edu_reviews, public.edu_attempts;
