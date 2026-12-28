CREATE TABLE public.nx_app_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  buyer_email text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total numeric NOT NULL DEFAULT 0,
  seller_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'Aguardando pagamento',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_app_orders_app_idx ON public.nx_app_orders(app_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.nx_app_orders TO authenticated;
GRANT ALL ON public.nx_app_orders TO service_role;
ALTER TABLE public.nx_app_orders ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.nx_app_orders_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it jsonb; out jsonb := '[]'::jsonb; lp text; p numeric; sum numeric := 0; sellers uuid[] := '{}'; luid uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    NEW.status := 'Aguardando pagamento';
    NEW.created_at := now();
    FOR it IN SELECT * FROM jsonb_array_elements(COALESCE(NEW.items,'[]'::jsonb)) LOOP
      p := COALESCE(NULLIF(it->>'price','')::numeric, 0);
      IF it ? 'lid' AND NULLIF(it->>'lid','') IS NOT NULL THEN
        SELECT l.price, l.user_id INTO lp, luid FROM public.nx_app_listings l
          WHERE l.id::text = it->>'lid' AND l.app_id = NEW.app_id;
        IF luid IS NULL THEN RAISE EXCEPTION 'Produto indisponível'; END IF;
        p := COALESCE(NULLIF(replace(regexp_replace(lp, '[^0-9,]', '', 'g'), ',', '.'),'')::numeric, 0);
        IF NOT luid = ANY(sellers) THEN sellers := sellers || luid; END IF;
      END IF;
      IF p < 0 THEN p := 0; END IF;
      sum := sum + p;
      out := out || jsonb_build_object('name', left(COALESCE(it->>'name',''),200), 'price', p, 'lid', it->'lid');
    END LOOP;
    NEW.items := out; NEW.total := sum; NEW.seller_ids := sellers;
  ELSE
    IF NEW.status NOT IN ('Aguardando pagamento','Pago','Enviado','Entregue','Cancelado') THEN
      RAISE EXCEPTION 'Status inválido';
    END IF;
    NEW.id := OLD.id; NEW.app_id := OLD.app_id; NEW.user_id := OLD.user_id; NEW.items := OLD.items;
    NEW.total := OLD.total; NEW.seller_ids := OLD.seller_ids; NEW.buyer_email := OLD.buyer_email;
    NEW.created_at := OLD.created_at; NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER nx_app_orders_guard BEFORE INSERT OR UPDATE ON public.nx_app_orders
  FOR EACH ROW EXECUTE FUNCTION public.nx_app_orders_guard();

CREATE POLICY "orders buyer read" ON public.nx_app_orders FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "orders staff read" ON public.nx_app_orders FOR SELECT TO authenticated USING (public.nx_app_is_staff(app_id));
CREATE POLICY "orders seller read" ON public.nx_app_orders FOR SELECT TO authenticated USING (auth.uid() = ANY(seller_ids));
CREATE POLICY "orders buyer insert" ON public.nx_app_orders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "orders staff update" ON public.nx_app_orders FOR UPDATE TO authenticated USING (public.nx_app_is_staff(app_id)) WITH CHECK (public.nx_app_is_staff(app_id));
CREATE POLICY "orders seller update" ON public.nx_app_orders FOR UPDATE TO authenticated USING (auth.uid() = ANY(seller_ids)) WITH CHECK (auth.uid() = ANY(seller_ids));

CREATE TABLE public.nx_app_subscriptions (
  app_id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  email text,
  plan text NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  renews_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, user_id)
);
GRANT SELECT, INSERT, UPDATE ON public.nx_app_subscriptions TO authenticated;
GRANT ALL ON public.nx_app_subscriptions TO service_role;
ALTER TABLE public.nx_app_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.nx_app_subs_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status NOT IN ('pendente','ativo','cancelado') THEN RAISE EXCEPTION 'Status inválido'; END IF;
  IF NOT public.nx_app_is_staff(NEW.app_id) THEN
    -- cliente só escolhe/cancela plano; ativação exige dono/admin (pagamento confirmado)
    IF TG_OP = 'INSERT' OR NEW.plan IS DISTINCT FROM OLD.plan THEN NEW.status := 'pendente'; NEW.renews_at := NULL;
    ELSIF NEW.status = 'ativo' AND OLD.status <> 'ativo' THEN NEW.status := OLD.status;
    END IF;
    IF NEW.status <> 'cancelado' AND TG_OP = 'UPDATE' AND NEW.renews_at IS DISTINCT FROM OLD.renews_at THEN NEW.renews_at := OLD.renews_at; END IF;
  ELSIF NEW.status = 'ativo' AND NEW.renews_at IS NULL THEN
    NEW.renews_at := now() + interval '30 days';
  END IF;
  IF TG_OP = 'UPDATE' THEN NEW.app_id := OLD.app_id; NEW.user_id := OLD.user_id; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER nx_app_subs_guard BEFORE INSERT OR UPDATE ON public.nx_app_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.nx_app_subs_guard();

CREATE POLICY "subs own read" ON public.nx_app_subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "subs staff read" ON public.nx_app_subscriptions FOR SELECT TO authenticated USING (public.nx_app_is_staff(app_id));
CREATE POLICY "subs own insert" ON public.nx_app_subscriptions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "subs own update" ON public.nx_app_subscriptions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "subs staff update" ON public.nx_app_subscriptions FOR UPDATE TO authenticated USING (public.nx_app_is_staff(app_id)) WITH CHECK (public.nx_app_is_staff(app_id));