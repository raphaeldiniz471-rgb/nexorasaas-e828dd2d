CREATE TABLE public.nexora_creative_quality_standard (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('video','image')),
  storage_path text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  fps numeric,
  duration_seconds numeric,
  resolution_tier text NOT NULL DEFAULT '4k',
  realism_tokens text[] NOT NULL DEFAULT '{}',
  motion_tokens text[] NOT NULL DEFAULT '{}',
  lighting_tokens text[] NOT NULL DEFAULT '{}',
  color_tokens text[] NOT NULL DEFAULT '{}',
  forbidden_tokens text[] NOT NULL DEFAULT '{}',
  analysis jsonb NOT NULL DEFAULT '{}'::jsonb,
  quality_score numeric NOT NULL DEFAULT 1,
  weight integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  scope text NOT NULL DEFAULT 'creative_studio',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.nexora_creative_quality_standard TO authenticated;
GRANT ALL ON public.nexora_creative_quality_standard TO service_role;
ALTER TABLE public.nexora_creative_quality_standard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "quality_standard_read_authenticated"
  ON public.nexora_creative_quality_standard
  FOR SELECT TO authenticated USING (true);

CREATE INDEX nexora_cqs_active_idx ON public.nexora_creative_quality_standard (scope, is_active, weight DESC);