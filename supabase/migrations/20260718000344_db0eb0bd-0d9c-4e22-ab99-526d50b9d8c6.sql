
-- 1) Entity definitions per generated SaaS project
CREATE TABLE public.saas_entity_defs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  icon TEXT,
  module TEXT,
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  relations JSONB NOT NULL DEFAULT '[]'::jsonb,
  automations JSONB NOT NULL DEFAULT '[]'::jsonb,
  kpis JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_gen JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, entity_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_entity_defs TO authenticated;
GRANT ALL ON public.saas_entity_defs TO service_role;
ALTER TABLE public.saas_entity_defs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner manages entity defs" ON public.saas_entity_defs
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE INDEX saas_entity_defs_project_idx ON public.saas_entity_defs(project_id);

-- 2) Records
CREATE TABLE public.saas_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  tags TEXT[] NOT NULL DEFAULT '{}',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  search_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_records TO authenticated;
GRANT ALL ON public.saas_records TO service_role;
ALTER TABLE public.saas_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner manages records" ON public.saas_records
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE INDEX saas_records_project_entity_idx ON public.saas_records(project_id, entity_key, created_at DESC);
CREATE INDEX saas_records_data_gin ON public.saas_records USING GIN (data);
CREATE INDEX saas_records_search_idx ON public.saas_records USING GIN (to_tsvector('simple', coalesce(search_text,'')));

-- 3) Events (automation trail)
CREATE TABLE public.saas_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_entity TEXT NOT NULL,
  source_record_id UUID,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  effects JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.saas_events TO authenticated;
GRANT ALL ON public.saas_events TO service_role;
ALTER TABLE public.saas_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner reads events" ON public.saas_events
  FOR SELECT USING (auth.uid() = owner_id);
CREATE POLICY "owner writes events" ON public.saas_events
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE INDEX saas_events_project_idx ON public.saas_events(project_id, created_at DESC);

-- 4) KPI snapshots (derived from real records)
CREATE TABLE public.saas_kpi_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kpi_key TEXT NOT NULL,
  value NUMERIC NOT NULL DEFAULT 0,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, kpi_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_kpi_snapshots TO authenticated;
GRANT ALL ON public.saas_kpi_snapshots TO service_role;
ALTER TABLE public.saas_kpi_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner manages kpis" ON public.saas_kpi_snapshots
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Updated-at trigger
CREATE OR REPLACE FUNCTION public.touch_saas_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_saas_entity_defs_updated BEFORE UPDATE ON public.saas_entity_defs
  FOR EACH ROW EXECUTE FUNCTION public.touch_saas_updated_at();
CREATE TRIGGER trg_saas_records_updated BEFORE UPDATE ON public.saas_records
  FOR EACH ROW EXECUTE FUNCTION public.touch_saas_updated_at();
