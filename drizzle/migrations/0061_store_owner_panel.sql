ALTER TABLE public.nx_app_listings
  ADD COLUMN IF NOT EXISTS image text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS base_key text,
  ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS by_staff boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.nx_app_listings_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  NEW.by_staff := public.nx_app_is_staff(NEW.app_id);
  IF NOT NEW.by_staff AND (NEW.base_key IS NOT NULL OR NEW.hidden) THEN
    RAISE EXCEPTION 'Somente o dono pode editar produtos da loja';
  END IF;
  IF NEW.image IS NOT NULL AND (length(NEW.image) > 600000 OR NOT (NEW.image LIKE 'https://%' OR NEW.image LIKE 'data:image/%')) THEN
    RAISE EXCEPTION 'Imagem inválida';
  END IF;
  NEW.name := left(trim(COALESCE(NEW.name,'')), 160);
  IF length(NEW.name) < 2 THEN RAISE EXCEPTION 'Nome do produto obrigatório'; END IF;
  NEW.description := left(NEW.description, 1000);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS nx_app_listings_guard_t ON public.nx_app_listings;
CREATE TRIGGER nx_app_listings_guard_t BEFORE INSERT OR UPDATE ON public.nx_app_listings
  FOR EACH ROW EXECUTE FUNCTION public.nx_app_listings_guard();

CREATE TABLE IF NOT EXISTS public.nx_app_views (
  id bigserial PRIMARY KEY,
  app_id text NOT NULL,
  item_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS nx_app_views_app_idx ON public.nx_app_views (app_id, created_at DESC);
GRANT INSERT ON public.nx_app_views TO anon, authenticated;
GRANT SELECT ON public.nx_app_views TO authenticated;
GRANT USAGE ON SEQUENCE public.nx_app_views_id_seq TO anon, authenticated;
GRANT ALL ON public.nx_app_views TO service_role;
ALTER TABLE public.nx_app_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "views insert" ON public.nx_app_views FOR INSERT TO anon, authenticated
  WITH CHECK (length(app_id) BETWEEN 1 AND 80 AND (item_key IS NULL OR length(item_key) <= 80));
CREATE POLICY "views staff read" ON public.nx_app_views FOR SELECT TO authenticated
  USING (public.nx_app_is_staff(app_id));