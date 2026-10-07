CREATE TABLE public.pd_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  topic text NOT NULL,
  category text NOT NULL DEFAULT 'Personalizada',
  level text NOT NULL DEFAULT 'iniciante',
  goal text,
  track text,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  progress int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'iniciada',
  favorite boolean NOT NULL DEFAULT false,
  quiz_score int,
  exercise_done boolean NOT NULL DEFAULT false,
  minutes int NOT NULL DEFAULT 20,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pd_lessons TO authenticated;
GRANT ALL ON public.pd_lessons TO service_role;
ALTER TABLE public.pd_lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pd_lessons own" ON public.pd_lessons FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX pd_lessons_user ON public.pd_lessons(user_id, updated_at DESC);

CREATE TABLE public.pd_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lesson_id uuid NOT NULL REFERENCES public.pd_lessons(id) ON DELETE CASCADE,
  section text,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pd_notes TO authenticated;
GRANT ALL ON public.pd_notes TO service_role;
ALTER TABLE public.pd_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pd_notes own" ON public.pd_notes FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.pd_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  track text NOT NULL,
  student_name text NOT NULL,
  code text NOT NULL UNIQUE DEFAULT upper(substr(md5(gen_random_uuid()::text),1,10)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, track)
);
GRANT SELECT, INSERT ON public.pd_certificates TO authenticated;
GRANT ALL ON public.pd_certificates TO service_role;
ALTER TABLE public.pd_certificates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pd_cert own read" ON public.pd_certificates FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "pd_cert own insert" ON public.pd_certificates FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);