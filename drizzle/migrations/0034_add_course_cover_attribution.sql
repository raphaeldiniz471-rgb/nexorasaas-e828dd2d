ALTER TABLE public.edu_journeys
  ADD COLUMN IF NOT EXISTS cover_source_url text,
  ADD COLUMN IF NOT EXISTS cover_source_name text,
  ADD COLUMN IF NOT EXISTS cover_author text,
  ADD COLUMN IF NOT EXISTS cover_license text,
  ADD COLUMN IF NOT EXISTS cover_query text;

COMMENT ON COLUMN public.edu_journeys.cover_prompt IS 'DEPRECATED: replaced by cover_query for licensed course cover discovery';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.edu_journeys TO authenticated;
GRANT ALL ON public.edu_journeys TO service_role;