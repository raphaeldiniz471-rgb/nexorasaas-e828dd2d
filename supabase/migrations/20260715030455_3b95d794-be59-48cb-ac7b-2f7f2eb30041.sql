
-- FASE 6.5 — Full Cognitive Architecture
CREATE TABLE IF NOT EXISTS public.nexora_brain_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_brain text NOT NULL,
  to_brain text NOT NULL,
  intent text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  correlation_id uuid,
  status text NOT NULL DEFAULT 'pending',
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);
GRANT SELECT ON public.nexora_brain_messages TO authenticated;
GRANT ALL ON public.nexora_brain_messages TO service_role;
ALTER TABLE public.nexora_brain_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_msg_read_auth" ON public.nexora_brain_messages FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_brain_msg_pair ON public.nexora_brain_messages(from_brain, to_brain, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_brain_msg_corr ON public.nexora_brain_messages(correlation_id);

CREATE TABLE IF NOT EXISTS public.nexora_brain_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task text NOT NULL,
  coordinator text NOT NULL DEFAULT 'brain-core',
  subtasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  assignments jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'planning',
  consensus_score numeric,
  final_output text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_plans TO authenticated;
GRANT ALL ON public.nexora_brain_plans TO service_role;
ALTER TABLE public.nexora_brain_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_plans_read_auth" ON public.nexora_brain_plans FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_debates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid REFERENCES public.nexora_brain_plans(id) ON DELETE CASCADE,
  topic text NOT NULL,
  arguments jsonb NOT NULL DEFAULT '[]'::jsonb,
  counter_arguments jsonb NOT NULL DEFAULT '[]'::jsonb,
  consensus jsonb,
  winner_brain text,
  quality numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_debates TO authenticated;
GRANT ALL ON public.nexora_brain_debates TO service_role;
ALTER TABLE public.nexora_brain_debates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_debates_read_auth" ON public.nexora_brain_debates FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_hierarchical_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  tier text NOT NULL,
  key text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  importance numeric NOT NULL DEFAULT 0.5,
  access_count integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_name, tier, key)
);
GRANT SELECT ON public.nexora_brain_hierarchical_memory TO authenticated;
GRANT ALL ON public.nexora_brain_hierarchical_memory TO service_role;
ALTER TABLE public.nexora_brain_hierarchical_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_hmem_read_auth" ON public.nexora_brain_hierarchical_memory FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_brain_hmem_tier ON public.nexora_brain_hierarchical_memory(brain_name, tier, importance DESC);

CREATE TABLE IF NOT EXISTS public.nexora_brain_discoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  discovery_type text NOT NULL,
  signature text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  co_occurrence integer NOT NULL DEFAULT 1,
  confidence numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_name, discovery_type, signature)
);
GRANT SELECT ON public.nexora_brain_discoveries TO authenticated;
GRANT ALL ON public.nexora_brain_discoveries TO service_role;
ALTER TABLE public.nexora_brain_discoveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_disc_read_auth" ON public.nexora_brain_discoveries FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_evolution (
  brain_name text PRIMARY KEY,
  age_days integer NOT NULL DEFAULT 0,
  experience integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  specialization numeric NOT NULL DEFAULT 0,
  reliability numeric NOT NULL DEFAULT 0.5,
  creativity numeric NOT NULL DEFAULT 0,
  speed numeric NOT NULL DEFAULT 0,
  precision_score numeric NOT NULL DEFAULT 0,
  independence numeric NOT NULL DEFAULT 0,
  reputation numeric NOT NULL DEFAULT 0.5,
  contribution numeric NOT NULL DEFAULT 0,
  born_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_evolution TO authenticated;
GRANT ALL ON public.nexora_brain_evolution TO service_role;
ALTER TABLE public.nexora_brain_evolution ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_evo_read_auth" ON public.nexora_brain_evolution FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_specialist_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposed_name text NOT NULL,
  parent_brain text,
  domain text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  load_score numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'suggested',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_specialist_proposals TO authenticated;
GRANT ALL ON public.nexora_brain_specialist_proposals TO service_role;
ALTER TABLE public.nexora_brain_specialist_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_sp_read_auth" ON public.nexora_brain_specialist_proposals FOR SELECT TO authenticated USING (true);

DO $$ BEGIN
  CREATE TRIGGER trg_brain_plans_uat BEFORE UPDATE ON public.nexora_brain_plans FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_hmem_uat BEFORE UPDATE ON public.nexora_brain_hierarchical_memory FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_evo_uat BEFORE UPDATE ON public.nexora_brain_evolution FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
