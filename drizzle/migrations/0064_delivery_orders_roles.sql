CREATE TABLE public.nx_dlv_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  buyer_email text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  total numeric NOT NULL DEFAULT 0,
  step int NOT NULL DEFAULT 0,
  track_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_dlv_orders_app_idx ON public.nx_dlv_orders(app_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.nx_dlv_orders TO authenticated;
GRANT ALL ON public.nx_dlv_orders TO service_role;
ALTER TABLE public.nx_dlv_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dlv own insert" ON public.nx_dlv_orders FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "dlv own read" ON public.nx_dlv_orders FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "dlv staff read" ON public.nx_dlv_orders FOR SELECT TO authenticated USING (public.nx_app_is_staff(app_id));
CREATE POLICY "dlv staff update" ON public.nx_dlv_orders FOR UPDATE TO authenticated USING (public.nx_app_is_staff(app_id)) WITH CHECK (public.nx_app_is_staff(app_id));
CREATE POLICY "dlv own track link" ON public.nx_dlv_orders FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.nx_dlv_orders_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid(); NEW.step := 0; NEW.created_at := now(); NEW.updated_at := now();
    NEW.buyer_email := (SELECT email FROM auth.users WHERE id = auth.uid());
    IF NEW.total < 0 OR NEW.total > 100000 THEN RAISE EXCEPTION 'Total inválido'; END IF;
  ELSE
    NEW.id := OLD.id; NEW.app_id := OLD.app_id; NEW.user_id := OLD.user_id; NEW.buyer_email := OLD.buyer_email;
    NEW.data := OLD.data; NEW.total := OLD.total; NEW.created_at := OLD.created_at; NEW.updated_at := now();
    IF NOT public.nx_app_is_staff(OLD.app_id) THEN
      NEW.step := OLD.step;
      IF OLD.track_code IS NOT NULL THEN NEW.track_code := OLD.track_code; END IF;
    END IF;
    IF NEW.step < 0 OR NEW.step > 20 THEN RAISE EXCEPTION 'Etapa inválida'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER nx_dlv_orders_guard BEFORE INSERT OR UPDATE ON public.nx_dlv_orders FOR EACH ROW EXECUTE FUNCTION public.nx_dlv_orders_guard();

CREATE TABLE public.nx_dlv_couriers (
  order_id uuid PRIMARY KEY,
  app_id text NOT NULL,
  courier_token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.nx_dlv_couriers TO authenticated;
GRANT ALL ON public.nx_dlv_couriers TO service_role;
ALTER TABLE public.nx_dlv_couriers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "courier insert by buyer" ON public.nx_dlv_couriers FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.nx_dlv_orders o WHERE o.id = order_id AND o.user_id = auth.uid() AND o.app_id = nx_dlv_couriers.app_id));
CREATE POLICY "courier staff read" ON public.nx_dlv_couriers FOR SELECT TO authenticated USING (public.nx_app_is_staff(app_id));