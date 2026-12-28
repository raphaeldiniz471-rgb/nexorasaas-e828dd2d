CREATE TABLE public.creative_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text,
  niche text,
  signature text NOT NULL,
  fingerprint jsonb NOT NULL DEFAULT '[]'::jsonb,
  identity jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.creative_memory TO authenticated;
GRANT ALL ON public.creative_memory TO service_role;

ALTER TABLE public.creative_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "creative_memory_read_authenticated"
ON public.creative_memory FOR SELECT TO authenticated USING (true);

CREATE INDEX creative_memory_niche_created_idx ON public.creative_memory (niche, created_at DESC);