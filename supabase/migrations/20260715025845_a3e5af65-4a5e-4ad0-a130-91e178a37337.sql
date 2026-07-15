
-- FASE 6.4 — Brain Freedom & Self-Evolution Engine
-- Auditável, compatível com 6.0/6.1/6.2/6.3.

CREATE TABLE IF NOT EXISTS public.nexora_brain_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  capability text NOT NULL,
  confidence numeric NOT NULL DEFAULT 0,
  quality numeric NOT NULL DEFAULT 0,
  experience integer NOT NULL DEFAULT 0,
  success_rate numeric NOT NULL DEFAULT 0,
  specialization numeric NOT NULL DEFAULT 0,
  independence numeric NOT NULL DEFAULT 0,
  freedom_level text NOT NULL DEFAULT 'LOCKED',
  active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_name, capability)
);
GRANT SELECT ON public.nexora_brain_capabilities TO authenticated;
GRANT ALL ON public.nexora_brain_capabilities TO service_role;
ALTER TABLE public.nexora_brain_capabilities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_capabilities_read_auth" ON public.nexora_brain_capabilities FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_skill_tree (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  skill text NOT NULL,
  parent_skill text,
  unlocked boolean NOT NULL DEFAULT false,
  level integer NOT NULL DEFAULT 0,
  xp integer NOT NULL DEFAULT 0,
  requirements jsonb NOT NULL DEFAULT '{}'::jsonb,
  unlocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_name, skill)
);
GRANT SELECT ON public.nexora_brain_skill_tree TO authenticated;
GRANT ALL ON public.nexora_brain_skill_tree TO service_role;
ALTER TABLE public.nexora_brain_skill_tree ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_skill_tree_read_auth" ON public.nexora_brain_skill_tree FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_reputation (
  brain_name text PRIMARY KEY,
  trust_score numeric NOT NULL DEFAULT 0.5,
  quality_score numeric NOT NULL DEFAULT 0.5,
  experience_score numeric NOT NULL DEFAULT 0,
  innovation_score numeric NOT NULL DEFAULT 0,
  collaboration_score numeric NOT NULL DEFAULT 0,
  stability_score numeric NOT NULL DEFAULT 0.5,
  autonomy_score numeric NOT NULL DEFAULT 0,
  independence_score numeric NOT NULL DEFAULT 0,
  freedom_level text NOT NULL DEFAULT 'LOCKED',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_reputation TO authenticated;
GRANT ALL ON public.nexora_brain_reputation TO service_role;
ALTER TABLE public.nexora_brain_reputation ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_reputation_read_auth" ON public.nexora_brain_reputation FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  goal text NOT NULL,
  metric text NOT NULL,
  target numeric NOT NULL DEFAULT 0,
  current numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  priority integer NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_goals TO authenticated;
GRANT ALL ON public.nexora_brain_goals TO service_role;
ALTER TABLE public.nexora_brain_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_goals_read_auth" ON public.nexora_brain_goals FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_knowledge_lifecycle (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  knowledge_type text NOT NULL,
  knowledge_id uuid NOT NULL,
  stage text NOT NULL DEFAULT 'NEW',
  transitions jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (knowledge_type, knowledge_id)
);
GRANT SELECT ON public.nexora_brain_knowledge_lifecycle TO authenticated;
GRANT ALL ON public.nexora_brain_knowledge_lifecycle TO service_role;
ALTER TABLE public.nexora_brain_knowledge_lifecycle ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_lifecycle_read_auth" ON public.nexora_brain_knowledge_lifecycle FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_self_critique (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  inference_id uuid,
  what_went_well text,
  what_went_wrong text,
  how_to_improve text,
  what_to_learn text,
  what_to_forget text,
  quality numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_self_critique TO authenticated;
GRANT ALL ON public.nexora_brain_self_critique TO service_role;
ALTER TABLE public.nexora_brain_self_critique ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_critique_read_auth" ON public.nexora_brain_self_critique FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_meta_learning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  strategy text NOT NULL,
  speed numeric NOT NULL DEFAULT 0,
  retention numeric NOT NULL DEFAULT 0,
  efficiency numeric NOT NULL DEFAULT 0,
  time_ms integer NOT NULL DEFAULT 0,
  failures integer NOT NULL DEFAULT 0,
  gains integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_name, strategy)
);
GRANT SELECT ON public.nexora_brain_meta_learning TO authenticated;
GRANT ALL ON public.nexora_brain_meta_learning TO service_role;
ALTER TABLE public.nexora_brain_meta_learning ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_meta_learning_read_auth" ON public.nexora_brain_meta_learning FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_cross_learning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_brain text NOT NULL,
  target_brain text NOT NULL,
  knowledge_type text NOT NULL,
  knowledge_id uuid,
  transfer_score numeric NOT NULL DEFAULT 0,
  credits jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_cross_learning TO authenticated;
GRANT ALL ON public.nexora_brain_cross_learning TO service_role;
ALTER TABLE public.nexora_brain_cross_learning ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_cross_learning_read_auth" ON public.nexora_brain_cross_learning FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.nexora_brain_freedom_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name text NOT NULL,
  version text,
  freedom_level text NOT NULL,
  action text NOT NULL,
  reason text,
  confidence numeric,
  impact numeric,
  risk numeric,
  rollback jsonb,
  approved boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_freedom_audit TO authenticated;
GRANT ALL ON public.nexora_brain_freedom_audit TO service_role;
ALTER TABLE public.nexora_brain_freedom_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_freedom_audit_read_auth" ON public.nexora_brain_freedom_audit FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.touch_updated_at_64() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DO $$ BEGIN
  CREATE TRIGGER trg_brain_capabilities_uat BEFORE UPDATE ON public.nexora_brain_capabilities FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_skill_tree_uat BEFORE UPDATE ON public.nexora_brain_skill_tree FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_reputation_uat BEFORE UPDATE ON public.nexora_brain_reputation FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_goals_uat BEFORE UPDATE ON public.nexora_brain_goals FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_lifecycle_uat BEFORE UPDATE ON public.nexora_brain_knowledge_lifecycle FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TRIGGER trg_brain_meta_learning_uat BEFORE UPDATE ON public.nexora_brain_meta_learning FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_64();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_brain_cap_brain ON public.nexora_brain_capabilities(brain_name);
CREATE INDEX IF NOT EXISTS idx_brain_skill_brain ON public.nexora_brain_skill_tree(brain_name);
CREATE INDEX IF NOT EXISTS idx_brain_goals_brain ON public.nexora_brain_goals(brain_name, status);
CREATE INDEX IF NOT EXISTS idx_brain_life_brain ON public.nexora_brain_knowledge_lifecycle(brain_name, stage);
CREATE INDEX IF NOT EXISTS idx_brain_critique_brain ON public.nexora_brain_self_critique(brain_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_brain_meta_brain ON public.nexora_brain_meta_learning(brain_name);
CREATE INDEX IF NOT EXISTS idx_brain_cross_pair ON public.nexora_brain_cross_learning(source_brain, target_brain);
CREATE INDEX IF NOT EXISTS idx_brain_freedom_audit_brain ON public.nexora_brain_freedom_audit(brain_name, created_at DESC);
