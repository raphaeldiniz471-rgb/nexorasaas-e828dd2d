ALTER TABLE public.ai_builder_projects
  ADD COLUMN IF NOT EXISTS experience_type TEXT,
  ADD COLUMN IF NOT EXISTS primary_goal TEXT,
  ADD COLUMN IF NOT EXISTS conversion_goal TEXT,
  ADD COLUMN IF NOT EXISTS architecture_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS architecture_plan JSONB;