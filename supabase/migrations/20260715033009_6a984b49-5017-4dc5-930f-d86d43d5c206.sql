
-- Deep task understanding
CREATE TABLE public.nexora_brain_task_understanding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  task_ref text,
  objective text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  constraints jsonb NOT NULL DEFAULT '[]'::jsonb,
  dependencies jsonb NOT NULL DEFAULT '[]'::jsonb,
  priorities jsonb NOT NULL DEFAULT '[]'::jsonb,
  success_criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  confidence numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_task_understanding TO authenticated;
GRANT ALL ON public.nexora_brain_task_understanding TO service_role;
ALTER TABLE public.nexora_brain_task_understanding ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read task_understanding" ON public.nexora_brain_task_understanding FOR SELECT TO authenticated USING (true);

-- Multi-step plans
CREATE TABLE public.nexora_brain_execution_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  understanding_id uuid REFERENCES public.nexora_brain_task_understanding(id) ON DELETE SET NULL,
  goal text,
  subproblems jsonb NOT NULL DEFAULT '[]'::jsonb,
  strategies jsonb NOT NULL DEFAULT '[]'::jsonb,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation_plan jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_execution_plans TO authenticated;
GRANT ALL ON public.nexora_brain_execution_plans TO service_role;
ALTER TABLE public.nexora_brain_execution_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read execution_plans" ON public.nexora_brain_execution_plans FOR SELECT TO authenticated USING (true);

-- Internal reasoning chains
CREATE TABLE public.nexora_brain_reasoning_chains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  plan_id uuid REFERENCES public.nexora_brain_execution_plans(id) ON DELETE SET NULL,
  chain jsonb NOT NULL DEFAULT '[]'::jsonb,
  concepts_used jsonb NOT NULL DEFAULT '[]'::jsonb,
  blocks_used jsonb NOT NULL DEFAULT '[]'::jsonb,
  patterns_used jsonb NOT NULL DEFAULT '[]'::jsonb,
  depth integer NOT NULL DEFAULT 1,
  confidence numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_reasoning_chains TO authenticated;
GRANT ALL ON public.nexora_brain_reasoning_chains TO service_role;
ALTER TABLE public.nexora_brain_reasoning_chains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read reasoning_chains" ON public.nexora_brain_reasoning_chains FOR SELECT TO authenticated USING (true);

-- Knowledge assembly (composed answers)
CREATE TABLE public.nexora_brain_assemblies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  chain_id uuid REFERENCES public.nexora_brain_reasoning_chains(id) ON DELETE SET NULL,
  components jsonb NOT NULL DEFAULT '[]'::jsonb,
  output jsonb NOT NULL DEFAULT '{}'::jsonb,
  reuse_ratio numeric NOT NULL DEFAULT 0,
  native_ratio numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_assemblies TO authenticated;
GRANT ALL ON public.nexora_brain_assemblies TO service_role;
ALTER TABLE public.nexora_brain_assemblies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read assemblies" ON public.nexora_brain_assemblies FOR SELECT TO authenticated USING (true);

-- Internal validations
CREATE TABLE public.nexora_brain_internal_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  assembly_id uuid REFERENCES public.nexora_brain_assemblies(id) ON DELETE SET NULL,
  checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  passed boolean NOT NULL DEFAULT false,
  score numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_internal_validations TO authenticated;
GRANT ALL ON public.nexora_brain_internal_validations TO service_role;
ALTER TABLE public.nexora_brain_internal_validations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read internal_validations" ON public.nexora_brain_internal_validations FOR SELECT TO authenticated USING (true);

-- Recursive improvement cycles
CREATE TABLE public.nexora_brain_improvement_iterations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  assembly_id uuid,
  iteration integer NOT NULL DEFAULT 1,
  critique jsonb NOT NULL DEFAULT '{}'::jsonb,
  improvement jsonb NOT NULL DEFAULT '{}'::jsonb,
  quality_before numeric NOT NULL DEFAULT 0,
  quality_after numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_improvement_iterations TO authenticated;
GRANT ALL ON public.nexora_brain_improvement_iterations TO service_role;
ALTER TABLE public.nexora_brain_improvement_iterations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read improvement_iterations" ON public.nexora_brain_improvement_iterations FOR SELECT TO authenticated USING (true);

-- Autonomous strategy selection
CREATE TABLE public.nexora_brain_strategy_selection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  task_type text NOT NULL,
  strategy text NOT NULL,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  avg_quality numeric NOT NULL DEFAULT 0,
  weight numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_id, task_type, strategy)
);
GRANT SELECT ON public.nexora_brain_strategy_selection TO authenticated;
GRANT ALL ON public.nexora_brain_strategy_selection TO service_role;
ALTER TABLE public.nexora_brain_strategy_selection ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read strategy_selection" ON public.nexora_brain_strategy_selection FOR SELECT TO authenticated USING (true);

-- Cognitive pattern discoveries
CREATE TABLE public.nexora_brain_pattern_discoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  domain text NOT NULL,
  pattern text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_pattern_discoveries TO authenticated;
GRANT ALL ON public.nexora_brain_pattern_discoveries TO service_role;
ALTER TABLE public.nexora_brain_pattern_discoveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read pattern_discoveries" ON public.nexora_brain_pattern_discoveries FOR SELECT TO authenticated USING (true);

-- Execution memory
CREATE TABLE public.nexora_brain_execution_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  task_ref text,
  decisions jsonb NOT NULL DEFAULT '[]'::jsonb,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  improvements jsonb NOT NULL DEFAULT '[]'::jsonb,
  alternatives jsonb NOT NULL DEFAULT '[]'::jsonb,
  duration_ms integer,
  quality numeric NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  used_gateway boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_execution_memory TO authenticated;
GRANT ALL ON public.nexora_brain_execution_memory TO service_role;
ALTER TABLE public.nexora_brain_execution_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read execution_memory" ON public.nexora_brain_execution_memory FOR SELECT TO authenticated USING (true);

-- Native independence score & self-calibration
CREATE TABLE public.nexora_brain_independence_score (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_id text NOT NULL,
  native_knowledge numeric NOT NULL DEFAULT 0,
  native_planning numeric NOT NULL DEFAULT 0,
  native_validation numeric NOT NULL DEFAULT 0,
  native_assembly numeric NOT NULL DEFAULT 0,
  native_reasoning numeric NOT NULL DEFAULT 0,
  native_discovery numeric NOT NULL DEFAULT 0,
  native_creativity numeric NOT NULL DEFAULT 0,
  native_optimization numeric NOT NULL DEFAULT 0,
  native_decisions numeric NOT NULL DEFAULT 0,
  native_memory numeric NOT NULL DEFAULT 0,
  native_learning numeric NOT NULL DEFAULT 0,
  native_execution numeric NOT NULL DEFAULT 0,
  overall numeric NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  precision_score numeric NOT NULL DEFAULT 0,
  creativity numeric NOT NULL DEFAULT 0,
  speed numeric NOT NULL DEFAULT 0,
  reuse numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_id)
);
GRANT SELECT ON public.nexora_brain_independence_score TO authenticated;
GRANT ALL ON public.nexora_brain_independence_score TO service_role;
ALTER TABLE public.nexora_brain_independence_score ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read independence_score" ON public.nexora_brain_independence_score FOR SELECT TO authenticated USING (true);
