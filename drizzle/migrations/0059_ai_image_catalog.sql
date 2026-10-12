CREATE TABLE public.ai_image_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path text NOT NULL UNIQUE,
  kind text NOT NULL DEFAULT 'item',
  subject text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  prompt text,
  uses integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_image_catalog TO service_role;
ALTER TABLE public.ai_image_catalog ENABLE ROW LEVEL SECURITY;
CREATE INDEX ai_image_catalog_tags_idx ON public.ai_image_catalog USING gin (tags);
CREATE INDEX ai_image_catalog_kind_idx ON public.ai_image_catalog (kind, subject);