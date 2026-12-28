CREATE TABLE public.nexora_presentations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.nx_workspaces(id) ON DELETE SET NULL,
  conversation_id uuid REFERENCES public.assistant_conversations(id) ON DELETE SET NULL,
  title text NOT NULL,
  request text NOT NULL,
  status text NOT NULL DEFAULT 'QUEUED',
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version > 0),
  aspect_ratio text NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9','4:3')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_presentations TO authenticated;
GRANT ALL ON public.nexora_presentations TO service_role;
ALTER TABLE public.nexora_presentations ENABLE ROW LEVEL SECURITY;
CREATE POLICY presentations_member_select ON public.nexora_presentations FOR SELECT TO authenticated USING (user_id = auth.uid() OR (workspace_id IS NOT NULL AND public.nx_ws_is_member(workspace_id, auth.uid())));
CREATE POLICY presentations_creator_insert ON public.nexora_presentations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND (workspace_id IS NULL OR public.nx_ws_can_write(workspace_id, auth.uid())));
CREATE POLICY presentations_writer_update ON public.nexora_presentations FOR UPDATE TO authenticated USING (user_id = auth.uid() OR (workspace_id IS NOT NULL AND public.nx_ws_can_write(workspace_id, auth.uid()))) WITH CHECK (user_id = auth.uid() OR (workspace_id IS NOT NULL AND public.nx_ws_can_write(workspace_id, auth.uid())));
CREATE POLICY presentations_writer_delete ON public.nexora_presentations FOR DELETE TO authenticated USING (user_id = auth.uid() OR (workspace_id IS NOT NULL AND public.nx_ws_can_write(workspace_id, auth.uid())));
CREATE INDEX nexora_presentations_user_updated_idx ON public.nexora_presentations(user_id, updated_at DESC);
CREATE INDEX nexora_presentations_workspace_idx ON public.nexora_presentations(workspace_id, updated_at DESC);

CREATE TABLE public.nexora_presentation_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  presentation_id uuid NOT NULL REFERENCES public.nexora_presentations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  model jsonb NOT NULL DEFAULT '{}'::jsonb,
  pdf_base64 text,
  pptx_base64 text,
  images_base64 text,
  audit jsonb NOT NULL DEFAULT '{}'::jsonb,
  change_note text NOT NULL DEFAULT 'Versão inicial',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (presentation_id, version)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_presentation_versions TO authenticated;
GRANT ALL ON public.nexora_presentation_versions TO service_role;
ALTER TABLE public.nexora_presentation_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY presentation_versions_access ON public.nexora_presentation_versions FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.nexora_presentations p WHERE p.id = presentation_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_is_member(p.workspace_id, auth.uid()))))) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.nexora_presentations p WHERE p.id = presentation_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_can_write(p.workspace_id, auth.uid())))));
CREATE INDEX nexora_presentation_versions_deck_idx ON public.nexora_presentation_versions(presentation_id, version DESC);

CREATE TABLE public.nexora_presentation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  presentation_id uuid NOT NULL REFERENCES public.nexora_presentations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version integer NOT NULL,
  state text NOT NULL DEFAULT 'PLANNING',
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  checkpoint jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts integer NOT NULL DEFAULT 0,
  error text,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_presentation_jobs TO authenticated;
GRANT ALL ON public.nexora_presentation_jobs TO service_role;
ALTER TABLE public.nexora_presentation_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY presentation_jobs_access ON public.nexora_presentation_jobs FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.nexora_presentations p WHERE p.id = presentation_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_is_member(p.workspace_id, auth.uid()))))) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.nexora_presentations p WHERE p.id = presentation_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_can_write(p.workspace_id, auth.uid())))));
CREATE INDEX nexora_presentation_jobs_deck_idx ON public.nexora_presentation_jobs(presentation_id, created_at DESC);

CREATE TABLE public.nexora_presentation_job_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.nexora_presentation_jobs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  state text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.nexora_presentation_job_events TO authenticated;
GRANT ALL ON public.nexora_presentation_job_events TO service_role;
ALTER TABLE public.nexora_presentation_job_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY presentation_events_access ON public.nexora_presentation_job_events FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.nexora_presentation_jobs j JOIN public.nexora_presentations p ON p.id = j.presentation_id WHERE j.id = job_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_is_member(p.workspace_id, auth.uid()))))) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.nexora_presentation_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  presentation_id uuid NOT NULL REFERENCES public.nexora_presentations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slide_id text,
  url text NOT NULL,
  source_url text NOT NULL,
  title text NOT NULL,
  author text,
  license text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (presentation_id, url)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_presentation_assets TO authenticated;
GRANT ALL ON public.nexora_presentation_assets TO service_role;
ALTER TABLE public.nexora_presentation_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY presentation_assets_access ON public.nexora_presentation_assets FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.nexora_presentations p WHERE p.id = presentation_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_is_member(p.workspace_id, auth.uid()))))) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.nexora_presentations p WHERE p.id = presentation_id AND (p.user_id = auth.uid() OR (p.workspace_id IS NOT NULL AND public.nx_ws_can_write(p.workspace_id, auth.uid())))));
CREATE INDEX nexora_presentation_assets_deck_idx ON public.nexora_presentation_assets(presentation_id);

CREATE OR REPLACE FUNCTION public.touch_nexora_presentation_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER trg_nexora_presentations_updated BEFORE UPDATE ON public.nexora_presentations FOR EACH ROW EXECUTE FUNCTION public.touch_nexora_presentation_updated_at();
CREATE TRIGGER trg_nexora_presentation_jobs_updated BEFORE UPDATE ON public.nexora_presentation_jobs FOR EACH ROW EXECUTE FUNCTION public.touch_nexora_presentation_updated_at();