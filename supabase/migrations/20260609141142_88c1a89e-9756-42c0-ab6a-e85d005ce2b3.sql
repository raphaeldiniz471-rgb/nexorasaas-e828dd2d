CREATE TABLE public.generated_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  spec jsonb NOT NULL,
  brand text,
  published_slug text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.generated_sites TO authenticated;
GRANT ALL ON public.generated_sites TO service_role;
ALTER TABLE public.generated_sites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own generated sites" ON public.generated_sites
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX generated_sites_user_created_idx ON public.generated_sites(user_id, created_at DESC);
CREATE TRIGGER generated_sites_touch_updated_at BEFORE UPDATE ON public.generated_sites
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();