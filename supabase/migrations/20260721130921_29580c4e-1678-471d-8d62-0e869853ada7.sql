
CREATE TABLE IF NOT EXISTS public.nexora_visual_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  storage_path text,
  source text NOT NULL DEFAULT 'user_upload',
  category text NOT NULL DEFAULT 'other',
  niche text,
  device text NOT NULL DEFAULT 'desktop',
  analysis jsonb NOT NULL DEFAULT '{}'::jsonb,
  palette text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  quality_score numeric(3,2) NOT NULL DEFAULT 0,
  diversity_hash text,
  status text NOT NULL DEFAULT 'active',
  usage_count integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nexora_visual_references_source_ck CHECK (source IN ('user_upload','ai_generated','seed','external')),
  CONSTRAINT nexora_visual_references_status_ck CHECK (status IN ('active','rejected','duplicate','pending')),
  CONSTRAINT nexora_visual_references_device_ck CHECK (device IN ('desktop','tablet','mobile'))
);

GRANT SELECT ON public.nexora_visual_references TO authenticated;
GRANT ALL ON public.nexora_visual_references TO service_role;

ALTER TABLE public.nexora_visual_references ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vref_read_authenticated" ON public.nexora_visual_references;
CREATE POLICY "vref_read_authenticated" ON public.nexora_visual_references
  FOR SELECT TO authenticated USING (status = 'active');

CREATE INDEX IF NOT EXISTS nexora_vref_category_idx ON public.nexora_visual_references(category);
CREATE INDEX IF NOT EXISTS nexora_vref_niche_idx ON public.nexora_visual_references(niche);
CREATE INDEX IF NOT EXISTS nexora_vref_quality_idx ON public.nexora_visual_references(quality_score DESC);
CREATE INDEX IF NOT EXISTS nexora_vref_status_idx ON public.nexora_visual_references(status);
CREATE INDEX IF NOT EXISTS nexora_vref_tags_gin ON public.nexora_visual_references USING GIN(tags);
CREATE UNIQUE INDEX IF NOT EXISTS nexora_vref_diversity_uq ON public.nexora_visual_references(category, coalesce(niche,''), diversity_hash) WHERE diversity_hash IS NOT NULL;

DROP TRIGGER IF EXISTS trg_touch_vref ON public.nexora_visual_references;
CREATE TRIGGER trg_touch_vref BEFORE UPDATE ON public.nexora_visual_references
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
