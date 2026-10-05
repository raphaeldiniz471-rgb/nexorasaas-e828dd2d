CREATE TABLE public.nx_app_state (
  app_id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_app_state TO authenticated;
GRANT ALL ON public.nx_app_state TO service_role;
ALTER TABLE public.nx_app_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own app state" ON public.nx_app_state FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.nx_app_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  price text,
  seller text CHECK (seller IS NULL OR char_length(seller) <= 80),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_app_listings_app_idx ON public.nx_app_listings(app_id, created_at DESC);
GRANT SELECT ON public.nx_app_listings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_app_listings TO authenticated;
GRANT ALL ON public.nx_app_listings TO service_role;
ALTER TABLE public.nx_app_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "listings public read" ON public.nx_app_listings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "listings own write" ON public.nx_app_listings FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "listings own update" ON public.nx_app_listings FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "listings own delete" ON public.nx_app_listings FOR DELETE TO authenticated USING (user_id = auth.uid());