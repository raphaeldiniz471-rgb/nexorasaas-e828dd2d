DELETE FROM public.finance_documents a
USING public.finance_documents b
WHERE a.user_id = b.user_id
  AND a.checksum = b.checksum
  AND a.checksum IS NOT NULL
  AND a.created_at > b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS finance_documents_user_checksum_uidx
  ON public.finance_documents (user_id, checksum)
  WHERE checksum IS NOT NULL;

CREATE INDEX IF NOT EXISTS finance_analyses_user_document_idx
  ON public.finance_analyses (user_id, document_id, created_at DESC);