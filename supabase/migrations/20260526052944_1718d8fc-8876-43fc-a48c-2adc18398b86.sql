
CREATE TABLE public.published_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  spec jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_published_sites_user ON public.published_sites(user_id);

ALTER TABLE public.published_sites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read sites"
ON public.published_sites FOR SELECT
USING (true);

CREATE POLICY "Owner can insert"
ON public.published_sites FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owner can update"
ON public.published_sites FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Owner can delete"
ON public.published_sites FOR DELETE
USING (auth.uid() = user_id);
