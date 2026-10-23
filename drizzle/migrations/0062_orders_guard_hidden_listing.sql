CREATE OR REPLACE FUNCTION public.nx_app_orders_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
          WHERE l.id::text = it->>'lid' AND l.app_id = NEW.app_id AND NOT l.hidden;
        IF luid IS NULL THEN RAISE EXCEPTION 'Produto indisponível'; END IF;
        p := COALESCE(NULLIF(replace(regexp_replace(lp, '[^0-9,]', '', 'g'), ',', '.'),'')::numeric, 0);
        IF NOT luid = ANY(sellers) THEN sellers := sellers || luid; END IF;
      END IF;
      IF p < 0 THEN p := 0; END IF;
      sum := sum + p;
      out := out || jsonb_build_object('name', left(COALESCE(it->>'name',''),200), 'price', p, 'lid', it->'lid', 'size', left(COALESCE(it->>'size',''),8));
    END LOOP;
    IF NULLIF(trim(COALESCE(NEW.coupon_code,'')),'') IS NOT NULL THEN
      SELECT c.kind, c.value INTO cp FROM public.nx_app_coupons c
        WHERE c.app_id = NEW.app_id AND c.code = upper(trim(NEW.coupon_code)) AND c.active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Cupom inválido'; END IF;
      disc := CASE WHEN cp.kind = 'percent' THEN round(sum * least(cp.value, 100) / 100, 2) ELSE least(cp.value, sum) END;
      NEW.coupon_code := upper(trim(NEW.coupon_code));
    ELSE NEW.coupon_code := NULL; END IF;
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