
-- 1) SYSTEM_SPECS: manifesto do sistema por projeto
CREATE TABLE public.system_specs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  system_type TEXT NOT NULL,
  intention JSONB NOT NULL DEFAULT '{}'::jsonb,
  manifest JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(project_id, version)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_specs TO authenticated;
GRANT ALL ON public.system_specs TO service_role;
ALTER TABLE public.system_specs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own system_specs" ON public.system_specs FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX system_specs_project_idx ON public.system_specs(project_id);

-- 2) SYSTEM_ENTITIES
CREATE TABLE public.system_entities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  spec_id UUID NOT NULL REFERENCES public.system_specs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  label TEXT,
  schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  relations JSONB NOT NULL DEFAULT '[]'::jsonb,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(spec_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_entities TO authenticated;
GRANT ALL ON public.system_entities TO service_role;
ALTER TABLE public.system_entities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own system_entities" ON public.system_entities FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX system_entities_spec_idx ON public.system_entities(spec_id);

-- 3) SYSTEM_STATES
CREATE TABLE public.system_states (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  spec_id UUID NOT NULL REFERENCES public.system_specs(id) ON DELETE CASCADE,
  entity_name TEXT NOT NULL,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  label TEXT,
  is_initial BOOLEAN NOT NULL DEFAULT false,
  is_terminal BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(spec_id, entity_name, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_states TO authenticated;
GRANT ALL ON public.system_states TO service_role;
ALTER TABLE public.system_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own system_states" ON public.system_states FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX system_states_spec_idx ON public.system_states(spec_id);

-- 4) SYSTEM_FLOWS
CREATE TABLE public.system_flows (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  spec_id UUID NOT NULL REFERENCES public.system_specs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  entity_name TEXT NOT NULL,
  from_state TEXT NOT NULL,
  to_state TEXT NOT NULL,
  trigger TEXT NOT NULL,
  action JSONB NOT NULL DEFAULT '{}'::jsonb,
  guards JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_flows TO authenticated;
GRANT ALL ON public.system_flows TO service_role;
ALTER TABLE public.system_flows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own system_flows" ON public.system_flows FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX system_flows_spec_idx ON public.system_flows(spec_id);

-- 5) SYSTEM_RECORDS: dados reais (linhas) de cada entidade
CREATE TABLE public.system_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  spec_id UUID NOT NULL REFERENCES public.system_specs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  entity_name TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  state TEXT,
  parent_id UUID REFERENCES public.system_records(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_records TO authenticated;
GRANT ALL ON public.system_records TO service_role;
ALTER TABLE public.system_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own system_records" ON public.system_records FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX system_records_spec_entity_idx ON public.system_records(spec_id, entity_name);
CREATE INDEX system_records_parent_idx ON public.system_records(parent_id);

-- Triggers updated_at (reusa touch_updated_at existente)
CREATE TRIGGER trg_system_specs_touch BEFORE UPDATE ON public.system_specs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_system_entities_touch BEFORE UPDATE ON public.system_entities
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_system_records_touch BEFORE UPDATE ON public.system_records
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Realtime
ALTER TABLE public.system_specs REPLICA IDENTITY FULL;
ALTER TABLE public.system_entities REPLICA IDENTITY FULL;
ALTER TABLE public.system_states REPLICA IDENTITY FULL;
ALTER TABLE public.system_flows REPLICA IDENTITY FULL;
ALTER TABLE public.system_records REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_specs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_entities;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_states;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_flows;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_records;
