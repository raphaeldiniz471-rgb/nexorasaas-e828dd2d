
-- 1. Domínios candidatos (Brain Discovery Engine)
CREATE TABLE public.nexora_brain_domain_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text NOT NULL,
  signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  frequency integer NOT NULL DEFAULT 1,
  overload_source text,
  recurrence_score numeric NOT NULL DEFAULT 0,
  novelty_score numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'detected',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (domain)
);
GRANT SELECT ON public.nexora_brain_domain_candidates TO authenticated;
GRANT ALL ON public.nexora_brain_domain_candidates TO service_role;
ALTER TABLE public.nexora_brain_domain_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read domain_candidates" ON public.nexora_brain_domain_candidates FOR SELECT TO authenticated USING (true);

-- 2. Blueprints de cérebros propostos (Brain Architect + Capability Generator)
CREATE TABLE public.nexora_brain_blueprints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES public.nexora_brain_domain_candidates(id) ON DELETE SET NULL,
  proposed_brain_id text NOT NULL,
  responsibilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  memory_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  strategies jsonb NOT NULL DEFAULT '[]'::jsonb,
  metrics_spec jsonb NOT NULL DEFAULT '[]'::jsonb,
  pipeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  bootstrap_knowledge jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_blueprints TO authenticated;
GRANT ALL ON public.nexora_brain_blueprints TO service_role;
ALTER TABLE public.nexora_brain_blueprints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read blueprints" ON public.nexora_brain_blueprints FOR SELECT TO authenticated USING (true);

-- 3. Simulações
CREATE TABLE public.nexora_brain_simulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blueprint_id uuid REFERENCES public.nexora_brain_blueprints(id) ON DELETE CASCADE,
  scenarios jsonb NOT NULL DEFAULT '[]'::jsonb,
  results jsonb NOT NULL DEFAULT '[]'::jsonb,
  quality numeric NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  passed_quality_gate boolean NOT NULL DEFAULT false,
  impact_score numeric NOT NULL DEFAULT 0,
  cognitive_cost numeric NOT NULL DEFAULT 0,
  net_gain numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_simulations TO authenticated;
GRANT ALL ON public.nexora_brain_simulations TO service_role;
ALTER TABLE public.nexora_brain_simulations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read brain_simulations" ON public.nexora_brain_simulations FOR SELECT TO authenticated USING (true);

-- 4. Detecções merge/split
CREATE TABLE public.nexora_brain_topology_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  brains jsonb NOT NULL DEFAULT '[]'::jsonb,
  reason text,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_topology_signals TO authenticated;
GRANT ALL ON public.nexora_brain_topology_signals TO service_role;
ALTER TABLE public.nexora_brain_topology_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read topology_signals" ON public.nexora_brain_topology_signals FOR SELECT TO authenticated USING (true);

-- 5. Indicadores agregados por blueprint/cérebro
CREATE TABLE public.nexora_brain_generation_indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_ref text NOT NULL,
  specialization numeric NOT NULL DEFAULT 0,
  reuse numeric NOT NULL DEFAULT 0,
  autonomy numeric NOT NULL DEFAULT 0,
  success_rate numeric NOT NULL DEFAULT 0,
  impact numeric NOT NULL DEFAULT 0,
  collaboration numeric NOT NULL DEFAULT 0,
  cognitive_cost numeric NOT NULL DEFAULT 0,
  net_gain numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brain_ref)
);
GRANT SELECT ON public.nexora_brain_generation_indicators TO authenticated;
GRANT ALL ON public.nexora_brain_generation_indicators TO service_role;
ALTER TABLE public.nexora_brain_generation_indicators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read generation_indicators" ON public.nexora_brain_generation_indicators FOR SELECT TO authenticated USING (true);
