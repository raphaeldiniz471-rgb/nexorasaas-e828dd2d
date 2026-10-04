ALTER TABLE public.ai_builder_projects ADD COLUMN IF NOT EXISTS site_state jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.ai_builder_versions ADD COLUMN IF NOT EXISTS site_state jsonb;