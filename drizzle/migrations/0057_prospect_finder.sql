CREATE TABLE public.px_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  place_id text NOT NULL,
  name text NOT NULL,
  category text, address text, phone text, website text, maps_url text,
  rating numeric, reviews int, lat double precision, lng double precision,
  hours text[], site_status text NOT NULL DEFAULT 'unknown',
  score int NOT NULL DEFAULT 0,
  crm_status text NOT NULL DEFAULT 'novo',
  notes text, tags text[] NOT NULL DEFAULT '{}', favorite boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, place_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.px_leads TO authenticated;
GRANT ALL ON public.px_leads TO service_role;
ALTER TABLE public.px_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "px_leads own" ON public.px_leads FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.px_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, query text NOT NULL, location text, radius_km int,
  results int NOT NULL DEFAULT 0, cost int NOT NULL DEFAULT 0, error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.px_searches TO authenticated;
GRANT ALL ON public.px_searches TO service_role;
ALTER TABLE public.px_searches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "px_searches own read" ON public.px_searches FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.px_credits (
  user_id uuid PRIMARY KEY, balance int NOT NULL DEFAULT 100 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.px_credits TO authenticated;
GRANT ALL ON public.px_credits TO service_role;
ALTER TABLE public.px_credits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "px_credits own read" ON public.px_credits FOR SELECT TO authenticated USING (user_id = auth.uid());