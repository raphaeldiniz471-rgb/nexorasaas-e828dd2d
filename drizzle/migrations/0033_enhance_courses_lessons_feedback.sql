ALTER TABLE public.edu_journeys
  ADD COLUMN IF NOT EXISTS cover_path text,
  ADD COLUMN IF NOT EXISTS cover_prompt text,
  ADD COLUMN IF NOT EXISTS cover_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS cover_error text,
  ADD COLUMN IF NOT EXISTS cover_version integer NOT NULL DEFAULT 1;

ALTER TABLE public.edu_videos
  ADD COLUMN IF NOT EXISTS editorial_role text,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.edu_lesson_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.edu_lessons(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 0 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lesson_id)
);

GRANT SELECT ON public.edu_lesson_feedback TO authenticated;
GRANT ALL ON public.edu_lesson_feedback TO service_role;
ALTER TABLE public.edu_lesson_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY edu_lesson_feedback_owner_select ON public.edu_lesson_feedback FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS edu_lesson_feedback_journey_idx ON public.edu_lesson_feedback(user_id, journey_id);
CREATE INDEX IF NOT EXISTS edu_lessons_journey_status_idx ON public.edu_lessons(user_id, journey_id, status);
CREATE INDEX IF NOT EXISTS edu_video_progress_video_idx ON public.edu_video_progress(video_id);
CREATE INDEX IF NOT EXISTS edu_answers_attempt_idx ON public.edu_answers(attempt_id);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.edu_video_progress;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.edu_mastery;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.edu_answers;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.edu_lesson_feedback;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;