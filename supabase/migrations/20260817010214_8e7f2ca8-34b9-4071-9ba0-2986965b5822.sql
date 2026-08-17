CREATE TABLE public.finance_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  storage_path text,
  mime_type text,
  file_size integer,
  checksum text,
  detected_format text,
  page_count integer,
  ocr_used boolean NOT NULL DEFAULT false,
  processing_status text NOT NULL DEFAULT 'UPLOADING',
  processing_error text,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_documents TO authenticated;
GRANT ALL ON public.finance_documents TO service_role;

ALTER TABLE public.finance_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own finance documents"
ON public.finance_documents FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER finance_documents_touch
BEFORE UPDATE ON public.finance_documents
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX finance_documents_user_idx ON public.finance_documents(user_id, created_at DESC);

ALTER TABLE public.finance_analyses
  ADD COLUMN IF NOT EXISTS document_id uuid REFERENCES public.finance_documents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS period_start date,
  ADD COLUMN IF NOT EXISTS period_end date,
  ADD COLUMN IF NOT EXISTS tx_count integer,
  ADD COLUMN IF NOT EXISTS processing_status text,
  ADD COLUMN IF NOT EXISTS warnings jsonb;