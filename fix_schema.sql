ALTER TABLE public.ai_builder_projects ADD COLUMN IF NOT EXISTS status text DEFAULT 'briefing';
GRANT ALL ON public.ai_builder_projects TO authenticated;
GRANT ALL ON public.ai_builder_projects TO service_role;
