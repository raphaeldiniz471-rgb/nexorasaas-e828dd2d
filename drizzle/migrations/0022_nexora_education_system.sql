CREATE TABLE public.edu_journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  goal text NOT NULL,
  category text NOT NULL DEFAULT 'geral',
  state text NOT NULL DEFAULT 'NEW',
  profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  exam_date date,
  minutes_per_day int NOT NULL DEFAULT 60,
  curriculum_confirmed boolean NOT NULL DEFAULT false,
  next_action jsonb NOT NULL DEFAULT '{}'::jsonb,
  study_minutes int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_curriculum_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  parent_id uuid REFERENCES public.edu_curriculum_nodes(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'topic',
  title text NOT NULL,
  objective text,
  position int NOT NULL DEFAULT 0,
  prerequisite_ids uuid[] NOT NULL DEFAULT '{}',
  weight numeric NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  node_id uuid REFERENCES public.edu_curriculum_nodes(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'reference',
  title text NOT NULL,
  url text,
  excerpt text,
  conflict text,
  retrieved_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  node_id uuid NOT NULL REFERENCES public.edu_curriculum_nodes(id) ON DELETE CASCADE,
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  step int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'LESSON_READY',
  strategy text NOT NULL DEFAULT 'padrao',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE TABLE public.edu_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  journey_id uuid REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  node_id uuid REFERENCES public.edu_curriculum_nodes(id) ON DELETE SET NULL,
  question_key uuid NOT NULL DEFAULT gen_random_uuid(),
  version int NOT NULL DEFAULT 1,
  subject text, topic text, subtopic text, skill text,
  difficulty int NOT NULL DEFAULT 2,
  question_type text NOT NULL DEFAULT 'multiple_choice',
  learning_objective text,
  stem text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation_status text NOT NULL DEFAULT 'pending',
  validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text,
  tags text[] NOT NULL DEFAULT '{}',
  used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_key, version)
);
-- Gabarito separado: nunca exposto ao navegador.
CREATE TABLE public.edu_question_keys (
  question_id uuid PRIMARY KEY REFERENCES public.edu_questions(id) ON DELETE CASCADE,
  correct_answer text NOT NULL,
  explanation text,
  hint text,
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE TABLE public.edu_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'exercise',
  title text NOT NULL,
  node_id uuid REFERENCES public.edu_curriculum_nodes(id) ON DELETE SET NULL,
  question_ids uuid[] NOT NULL DEFAULT '{}',
  blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'READY',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.edu_assessments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  number int NOT NULL,
  status text NOT NULL DEFAULT 'STARTED',
  score numeric, max_score numeric, percent numeric,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz, locked_at timestamptz, evaluated_at timestamptz,
  UNIQUE (assessment_id, number)
);
CREATE TABLE public.edu_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.edu_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.edu_questions(id),
  user_id uuid NOT NULL,
  answer text,
  tries int NOT NULL DEFAULT 1,
  is_correct boolean,
  points numeric,
  feedback text,
  answered_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);
CREATE TABLE public.edu_mastery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  node_id uuid NOT NULL REFERENCES public.edu_curriculum_nodes(id) ON DELETE CASCADE,
  mastery numeric NOT NULL DEFAULT 0,
  self_difficulty int,
  attempts int NOT NULL DEFAULT 0,
  correct int NOT NULL DEFAULT 0,
  error_streak int NOT NULL DEFAULT 0,
  interval_days numeric NOT NULL DEFAULT 1,
  ease numeric NOT NULL DEFAULT 2.5,
  last_studied_at timestamptz,
  next_review_at timestamptz,
  UNIQUE (journey_id, node_id)
);
CREATE TABLE public.edu_plan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  node_id uuid REFERENCES public.edu_curriculum_nodes(id) ON DELETE CASCADE,
  day date NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  minutes int NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'pending',
  plan_version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  node_id uuid REFERENCES public.edu_curriculum_nodes(id) ON DELETE CASCADE,
  title text NOT NULL, url text NOT NULL, channel text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid REFERENCES public.edu_journeys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  type text NOT NULL,
  module text NOT NULL DEFAULT 'orchestrator',
  level text NOT NULL DEFAULT 'info',
  latency_ms int,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX edu_nodes_journey ON public.edu_curriculum_nodes(journey_id);
CREATE INDEX edu_events_journey ON public.edu_events(journey_id, created_at DESC);
CREATE INDEX edu_plan_journey ON public.edu_plan_items(journey_id, day);
CREATE INDEX edu_journeys_user ON public.edu_journeys(user_id, updated_at DESC);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['edu_journeys','edu_curriculum_nodes','edu_sources','edu_lessons','edu_questions','edu_assessments','edu_attempts','edu_answers','edu_mastery','edu_plan_items','edu_videos','edu_events'] LOOP
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY owner_select ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid())', t);
  END LOOP;
END $$;
GRANT ALL ON public.edu_question_keys TO service_role;
ALTER TABLE public.edu_question_keys ENABLE ROW LEVEL SECURITY;

-- LOCK: respostas imutáveis após envio; tentativa finalizada não volta.
CREATE OR REPLACE FUNCTION public.edu_guard_answer() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE st text;
BEGIN
  SELECT status INTO st FROM public.edu_attempts WHERE id = COALESCE(NEW.attempt_id, OLD.attempt_id);
  IF st NOT IN ('STARTED','IN_PROGRESS') THEN
    IF TG_OP = 'DELETE' OR TG_OP = 'INSERT' OR NEW.answer IS DISTINCT FROM OLD.answer OR NEW.tries IS DISTINCT FROM OLD.tries THEN
      RAISE EXCEPTION 'Tentativa bloqueada (%): respostas não podem ser alteradas', st;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER edu_answers_lock BEFORE INSERT OR UPDATE OR DELETE ON public.edu_answers FOR EACH ROW EXECUTE FUNCTION public.edu_guard_answer();

CREATE OR REPLACE FUNCTION public.edu_guard_attempt() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status = 'EVALUATED' THEN RAISE EXCEPTION 'Tentativa avaliada é imutável'; END IF;
  IF OLD.status IN ('SUBMITTED','LOCKED','EVALUATING') AND NEW.status IN ('STARTED','IN_PROGRESS','REVIEW') THEN
    RAISE EXCEPTION 'Tentativa bloqueada não pode ser reaberta';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER edu_attempts_lock BEFORE UPDATE ON public.edu_attempts FOR EACH ROW EXECUTE FUNCTION public.edu_guard_attempt();

-- Questão já usada não é alterada silenciosamente: exige nova versão.
CREATE OR REPLACE FUNCTION public.edu_guard_question() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.used AND (NEW.stem IS DISTINCT FROM OLD.stem OR NEW.options IS DISTINCT FROM OLD.options OR NEW.question_type IS DISTINCT FROM OLD.question_type) THEN
    RAISE EXCEPTION 'Questão já utilizada: crie uma nova versão';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER edu_questions_version BEFORE UPDATE ON public.edu_questions FOR EACH ROW EXECUTE FUNCTION public.edu_guard_question();
CREATE OR REPLACE FUNCTION public.edu_guard_key() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (SELECT used FROM public.edu_questions WHERE id = OLD.question_id) AND NEW.correct_answer IS DISTINCT FROM OLD.correct_answer THEN
    RAISE EXCEPTION 'Gabarito de questão utilizada não pode mudar';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER edu_keys_version BEFORE UPDATE ON public.edu_question_keys FOR EACH ROW EXECUTE FUNCTION public.edu_guard_key();