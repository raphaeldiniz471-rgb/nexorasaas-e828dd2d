CREATE TABLE public.nx_app_stock (
  app_id text NOT NULL,
  item_name text NOT NULL,
  qty integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, item_name)
);
GRANT SELECT ON public.nx_app_stock TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.nx_app_stock TO authenticated;
GRANT ALL ON public.nx_app_stock TO service_role;
ALTER TABLE public.nx_app_stock ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stock public read" ON public.nx_app_stock FOR SELECT USING (true);
CREATE POLICY "stock staff write" ON public.nx_app_stock FOR ALL TO authenticated
  USING (public.nx_app_is_staff(app_id)) WITH CHECK (public.nx_app_is_staff(app_id));

-- Estoque: bloqueia pedido de item esgotado e baixa ao confirmar pagamento.
CREATE OR REPLACE FUNCTION public.nx_app_stock_check()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR r IN SELECT i->>'name' n, count(*) c FROM jsonb_array_elements(COALESCE(NEW.items,'[]'::jsonb)) i GROUP BY 1 LOOP
      IF EXISTS (SELECT 1 FROM public.nx_app_stock s WHERE s.app_id = NEW.app_id::text AND s.item_name = r.n AND s.qty < r.c) THEN
        RAISE EXCEPTION 'Produto esgotado: %', r.n;
      END IF;
    END LOOP;
  ELSIF NEW.status = 'Pago' AND OLD.status = 'Aguardando pagamento' THEN
    FOR r IN SELECT i->>'name' n, count(*) c FROM jsonb_array_elements(COALESCE(NEW.items,'[]'::jsonb)) i GROUP BY 1 LOOP
      UPDATE public.nx_app_stock SET qty = greatest(0, qty - r.c), updated_at = now()
        WHERE app_id = NEW.app_id::text AND item_name = r.n;
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER nx_app_orders_stock BEFORE INSERT OR UPDATE OF status ON public.nx_app_orders
  FOR EACH ROW EXECUTE FUNCTION public.nx_app_stock_check();