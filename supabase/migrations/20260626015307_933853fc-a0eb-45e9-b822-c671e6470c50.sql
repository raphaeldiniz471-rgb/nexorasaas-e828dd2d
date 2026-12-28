
-- Add project_id to user_api_keys and connector_logs for per-project connectors
ALTER TABLE public.user_api_keys
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE;

ALTER TABLE public.connector_logs
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE;

-- Replace unique to allow same provider/label across different projects
ALTER TABLE public.user_api_keys
  DROP CONSTRAINT IF EXISTS user_api_keys_user_id_provider_label_key;

CREATE UNIQUE INDEX IF NOT EXISTS user_api_keys_user_project_provider_label_key
  ON public.user_api_keys (user_id, COALESCE(project_id, '00000000-0000-0000-0000-000000000000'::uuid), provider, label);

CREATE INDEX IF NOT EXISTS user_api_keys_project_idx
  ON public.user_api_keys (project_id);

CREATE INDEX IF NOT EXISTS connector_logs_project_idx
  ON public.connector_logs (project_id, created_at DESC);
