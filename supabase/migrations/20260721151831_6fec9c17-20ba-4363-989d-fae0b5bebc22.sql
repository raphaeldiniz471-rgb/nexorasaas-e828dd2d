
CREATE TABLE public.project_master_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','locked','generating','ready','invalid')),
  document jsonb NOT NULL DEFAULT '{}'::jsonb,
  checksum text NOT NULL DEFAULT '',
  audit jsonb NOT NULL DEFAULT '{}'::jsonb,
  locked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_master_documents TO authenticated;
GRANT ALL ON public.project_master_documents TO service_role;

ALTER TABLE public.project_master_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "master_docs_owner_all" ON public.project_master_documents
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_master_docs_project ON public.project_master_documents(project_id);
CREATE INDEX idx_master_docs_user ON public.project_master_documents(user_id);

CREATE TRIGGER update_master_docs_updated_at
  BEFORE UPDATE ON public.project_master_documents
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.project_master_document_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  master_id uuid NOT NULL REFERENCES public.project_master_documents(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  version integer NOT NULL,
  document jsonb NOT NULL,
  diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.project_master_document_history TO authenticated;
GRANT ALL ON public.project_master_document_history TO service_role;

ALTER TABLE public.project_master_document_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "master_history_owner_read" ON public.project_master_document_history
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "master_history_owner_insert" ON public.project_master_document_history
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_master_history_master ON public.project_master_document_history(master_id, version DESC);
