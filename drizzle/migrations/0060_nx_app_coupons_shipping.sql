CREATE TABLE public.nx_app_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id text NOT NULL,
  code text NOT NULL,
  kind text NOT NULL DEFAULT 'percent' CHECK (kind IN ('percent','fixed')),
  value numeric NOT NULL CHECK (value > 0),
  active boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (code ~ '^[A-Z0-9_-]{3,30}$'),
  CHECK (kind <> 'percent' OR value <= 100)
);
CREATE UNIQUE INDEX nx_app_coupons_code_idx ON public.nx_app_coupons (app_id, code);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_app_coupons TO authenticated;
GRANT ALL ON public.nx_app_coupons TO service_role;
ALTER TABLE public.nx_app_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coupons staff read" ON public.nx_app_coupons FOR SELECT TO authenticated USING (public.nx_app_is_staff(app_id));
CREATE POLICY "coupons staff insert" ON public.nx_app_coupons FOR INSERT TO authenticated WITH CHECK (public.nx_app_is_staff(app_id));
CREATE POLICY "coupons staff update" ON public.nx_app_coupons FOR UPDATE TO authenticated USING (public.nx_app_is_staff(app_id)) WITH CHECK (public.nx_app_is_staff(app_id));
CREATE POLICY "coupons staff delete" ON public.nx_app_coupons FOR DELETE TO authenticated USING (public.nx_app_is_staff(app_id));

CREATE OR REPLACE FUNCTION public.nx_app_coupon_check(_app text, _code text)
RETURNS TABLE(code text, kind text, value numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.code, c.kind, c.value FROM public.nx_app_coupons c
  WHERE c.app_id = _app AND c.code = upper(trim(_code)) AND c.active LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.nx_app_coupon_check(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.nx_app_shipping_quote(_uf text, _subtotal numeric, _method text)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE u text := upper(coalesce(_uf,'')); pac numeric; exp numeric;
BEGIN
  IF u = ANY(ARRAY['SP','RJ','MG','ES']) THEN pac := 14.9; exp := 24.9;
  ELSIF u = ANY(ARRAY['PR','SC','RS']) THEN pac := 17.9; exp := 29.9;
  ELSIF u = ANY(ARRAY['DF','GO','MT','MS']) THEN pac := 21.9; exp := 36.9;
  ELSIF u = ANY(ARRAY['BA','SE','AL','PE','PB','RN','CE','PI','MA']) THEN pac := 24.9; exp := 42.9;
  ELSIF u = ANY(ARRAY['AM','PA','AC','RO','RR','AP','TO']) THEN pac := 29.9; exp := 52.9;
  ELSE RETURN NULL; END IF;
  IF _method = 'express' THEN RETURN exp; END IF;
  IF _method = 'pac' THEN RETURN CASE WHEN _subtotal >= 199 THEN 0 ELSE pac END; END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.nx_cpf_valid(_cpf text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE s text := regexp_replace(coalesce(_cpf,''), '\D', '', 'g'); t int; i int; n int;
BEGIN
  IF length(s) <> 11 OR s ~ '^(\d)\1+$' THEN RETURN false; END IF;
  FOR t IN 9..10 LOOP
    n := 0;
    FOR i IN 1..t LOOP n := n + substr(s, i, 1)::int * (t + 2 - i); END LOOP;
    IF ((10 * n) % 11) % 10 <> substr(s, t + 1, 1)::int THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END $$;

ALTER TABLE public.nx_app_orders
  ADD COLUMN subtotal numeric NOT NULL DEFAULT 0,
  ADD COLUMN discount numeric NOT NULL DEFAULT 0,
  ADD COLUMN coupon_code text,
  ADD COLUMN shipping_cost numeric NOT NULL DEFAULT 0,
  ADD COLUMN shipping jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.nx_app_orders_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE it jsonb; out jsonb := '[]'::jsonb; lp text; p numeric; sum numeric := 0; sellers uuid[] := '{}'; luid uuid;
  cp record; disc numeric := 0; sh jsonb; cost numeric := 0; cep text;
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
      out := out || jsonb_build_object('name', left(COALESCE(it->>'name',''),200), 'price', p, 'lid', it->'lid', 'size', left(COALESCE(it->>'size',''),8));
    END LOOP;
    -- Cupom: só o cadastrado e ativo pelo dono vale; desconto calculado aqui.
    IF NULLIF(trim(COALESCE(NEW.coupon_code,'')),'') IS NOT NULL THEN
      SELECT c.kind, c.value INTO cp FROM public.nx_app_coupons c
        WHERE c.app_id = NEW.app_id AND c.code = upper(trim(NEW.coupon_code)) AND c.active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Cupom inválido'; END IF;
      disc := CASE WHEN cp.kind = 'percent' THEN round(sum * least(cp.value, 100) / 100, 2) ELSE least(cp.value, sum) END;
      NEW.coupon_code := upper(trim(NEW.coupon_code));
    ELSE NEW.coupon_code := NULL; END IF;
    -- Entrega: endereço completo + frete recalculado pela tabela oficial.
    sh := COALESCE(NEW.shipping, '{}'::jsonb);
    IF sh <> '{}'::jsonb THEN
      cep := regexp_replace(COALESCE(sh->>'cep',''), '\D', '', 'g');
      IF length(cep) <> 8 THEN RAISE EXCEPTION 'CEP inválido'; END IF;
      IF NOT public.nx_cpf_valid(sh->>'cpf') THEN RAISE EXCEPTION 'CPF inválido'; END IF;
      IF length(trim(COALESCE(sh->>'name',''))) < 3 OR length(trim(COALESCE(sh->>'street',''))) < 2 OR length(trim(COALESCE(sh->>'number',''))) < 1 OR length(trim(COALESCE(sh->>'city',''))) < 2 THEN
        RAISE EXCEPTION 'Endereço incompleto';
      END IF;
      cost := public.nx_app_shipping_quote(sh->>'uf', sum - disc, sh->>'method');
      IF cost IS NULL THEN RAISE EXCEPTION 'Frete indisponível'; END IF;
      NEW.shipping := jsonb_build_object(
        'name', left(trim(sh->>'name'),120), 'cpf', regexp_replace(sh->>'cpf','\D','','g'), 'phone', left(COALESCE(sh->>'phone',''),30),
        'cep', cep, 'street', left(trim(sh->>'street'),160), 'number', left(trim(sh->>'number'),20), 'complement', left(COALESCE(sh->>'complement',''),80),
        'district', left(COALESCE(sh->>'district',''),80), 'city', left(trim(sh->>'city'),80), 'uf', upper(left(sh->>'uf',2)), 'method', sh->>'method');
    END IF;
    NEW.items := out; NEW.subtotal := sum; NEW.discount := disc; NEW.shipping_cost := cost;
    NEW.total := sum - disc + cost; NEW.seller_ids := sellers;
  ELSE
    IF NEW.status NOT IN ('Aguardando pagamento','Pago','Enviado','Entregue','Cancelado') THEN
      RAISE EXCEPTION 'Status inválido';
    END IF;
    NEW.id := OLD.id; NEW.app_id := OLD.app_id; NEW.user_id := OLD.user_id; NEW.items := OLD.items;
    NEW.total := OLD.total; NEW.seller_ids := OLD.seller_ids; NEW.buyer_email := OLD.buyer_email;
    NEW.subtotal := OLD.subtotal; NEW.discount := OLD.discount; NEW.coupon_code := OLD.coupon_code;
    NEW.shipping_cost := OLD.shipping_cost; NEW.shipping := OLD.shipping;
    NEW.created_at := OLD.created_at; NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $function$;