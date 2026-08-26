CREATE TABLE public.nexora_site_visits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  visitor_id text NOT NULL UNIQUE,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  visits integer NOT NULL DEFAULT 1,
  converted_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.nexora_site_visits TO service_role;

ALTER TABLE public.nexora_site_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read site visits"
ON public.nexora_site_visits FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()));

CREATE INDEX nexora_site_visits_first_seen_idx ON public.nexora_site_visits (first_seen_at);
CREATE INDEX nexora_site_visits_last_seen_idx ON public.nexora_site_visits (last_seen_at);
CREATE INDEX nexora_site_visits_converted_idx ON public.nexora_site_visits (converted_user_id);

CREATE TRIGGER nexora_site_visits_touch
BEFORE UPDATE ON public.nexora_site_visits
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();