CREATE TABLE IF NOT EXISTS public.nexora_media_bank (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  niche TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  width INTEGER,
  height INTEGER,
  photographer TEXT,
  source TEXT NOT NULL DEFAULT 'pexels',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (niche, url)
);

CREATE INDEX IF NOT EXISTS nexora_media_bank_niche_idx ON public.nexora_media_bank (niche);

GRANT SELECT ON public.nexora_media_bank TO anon;
GRANT SELECT ON public.nexora_media_bank TO authenticated;
GRANT ALL ON public.nexora_media_bank TO service_role;

ALTER TABLE public.nexora_media_bank ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Media bank is publicly readable"
ON public.nexora_media_bank FOR SELECT
TO anon, authenticated
USING (true);