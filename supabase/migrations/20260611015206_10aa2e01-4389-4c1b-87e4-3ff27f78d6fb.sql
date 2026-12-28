
ALTER TABLE public.published_sites ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_published_sites_project ON public.published_sites(project_id);

CREATE TABLE IF NOT EXISTS public.custom_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.ai_builder_projects(id) ON DELETE SET NULL,
  domain text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_domains TO authenticated;
GRANT ALL ON public.custom_domains TO service_role;

ALTER TABLE public.custom_domains ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages own custom domains" ON public.custom_domains
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_custom_domains_user ON public.custom_domains(user_id);
CREATE INDEX IF NOT EXISTS idx_custom_domains_project ON public.custom_domains(project_id);

CREATE TRIGGER trg_custom_domains_updated_at
  BEFORE UPDATE ON public.custom_domains
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
