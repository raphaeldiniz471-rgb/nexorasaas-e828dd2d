-- ─── CATÁLOGO DE TLDs ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.domain_tlds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tld text NOT NULL UNIQUE,
  normalized_tld text NOT NULL UNIQUE,
  category text NOT NULL DEFAULT 'genericos',
  country_code text,
  registry text,
  provider text NOT NULL DEFAULT 'generic',
  available boolean NOT NULL DEFAULT true,
  supports_registration boolean NOT NULL DEFAULT true,
  supports_renewal boolean NOT NULL DEFAULT true,
  supports_transfer boolean NOT NULL DEFAULT true,
  supports_dns boolean NOT NULL DEFAULT true,
  supports_dnssec boolean NOT NULL DEFAULT false,
  supports_privacy boolean NOT NULL DEFAULT false,
  requires_document boolean NOT NULL DEFAULT false,
  requires_local_presence boolean NOT NULL DEFAULT false,
  minimum_registration_years integer NOT NULL DEFAULT 1,
  maximum_registration_years integer NOT NULL DEFAULT 10,
  featured_tld boolean NOT NULL DEFAULT false,
  priority text NOT NULL DEFAULT 'NORMAL',
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS domain_tlds_normalized_idx ON public.domain_tlds (normalized_tld);
CREATE INDEX IF NOT EXISTS domain_tlds_priority_idx ON public.domain_tlds (priority, category);

CREATE TABLE IF NOT EXISTS public.domain_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tld_id uuid NOT NULL REFERENCES public.domain_tlds(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'generic',
  currency text NOT NULL DEFAULT 'BRL',
  provider_registration_cost integer,
  provider_renewal_cost integer,
  nexora_registration_price integer,
  nexora_renewal_price integer,
  pro_registration_price integer,
  pro_renewal_price integer,
  enterprise_registration_price integer,
  enterprise_renewal_price integer,
  minimum_margin integer NOT NULL DEFAULT 0,
  promotional_price integer,
  promotion_active boolean NOT NULL DEFAULT false,
  promotion_starts_at timestamptz,
  promotion_ends_at timestamptz,
  subsidized boolean NOT NULL DEFAULT false,
  max_subsidy integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tld_id, currency)
);

CREATE TABLE IF NOT EXISTS public.domain_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tld_id uuid REFERENCES public.domain_tlds(id) ON DELETE CASCADE,
  plan text,
  currency text NOT NULL DEFAULT 'BRL',
  discount_type text NOT NULL DEFAULT 'percent',
  discount_value integer NOT NULL DEFAULT 0,
  fixed_price integer,
  first_year_only boolean NOT NULL DEFAULT true,
  renewal_price integer,
  max_domains_per_user integer,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.domain_price_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tld_id uuid REFERENCES public.domain_tlds(id) ON DELETE SET NULL,
  tld text,
  field text NOT NULL,
  previous_value integer,
  new_value integer,
  currency text NOT NULL DEFAULT 'BRL',
  changed_by uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.domain_pricing_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tld text,
  kind text NOT NULL,
  severity text NOT NULL DEFAULT 'warn',
  message text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.domain_orders
  ADD COLUMN IF NOT EXISTS plan text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS provider_cost_cents integer,
  ADD COLUMN IF NOT EXISTS discount_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS subsidy_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS renewal_price_cents integer,
  ADD COLUMN IF NOT EXISTS premium boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS promotion_id uuid,
  ADD COLUMN IF NOT EXISTS pricing jsonb NOT NULL DEFAULT '{}'::jsonb;

-- ─── SEGURANÇA ──────────────────────────────────────────────────────────────
GRANT ALL ON public.domain_tlds, public.domain_prices, public.domain_promotions,
  public.domain_price_audit, public.domain_pricing_alerts TO service_role;
GRANT SELECT ON public.domain_tlds, public.domain_prices, public.domain_promotions,
  public.domain_price_audit, public.domain_pricing_alerts TO authenticated;

ALTER TABLE public.domain_tlds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domain_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domain_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domain_price_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domain_pricing_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins read tlds" ON public.domain_tlds FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "admins read prices" ON public.domain_prices FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "admins read promotions" ON public.domain_promotions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "admins read price audit" ON public.domain_price_audit FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "admins read pricing alerts" ON public.domain_pricing_alerts FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

-- Catálogo comercial seguro (sem custo/margem/subsídio) para qualquer usuário.
CREATE OR REPLACE FUNCTION public.domain_catalog_public(_currency text DEFAULT 'BRL')
RETURNS TABLE (
  tld text, category text, country_code text, provider text, priority text,
  featured_tld boolean, available boolean, supports_registration boolean,
  supports_transfer boolean, requires_document boolean,
  minimum_registration_years integer, maximum_registration_years integer,
  currency text, registration_price integer, renewal_price integer,
  pro_registration_price integer, pro_renewal_price integer,
  promotional_price integer, promotion_active boolean, note text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.tld, t.category, t.country_code, t.provider, t.priority,
         t.featured_tld, t.available, t.supports_registration,
         t.supports_transfer, t.requires_document,
         t.minimum_registration_years, t.maximum_registration_years,
         p.currency, p.nexora_registration_price, p.nexora_renewal_price,
         p.pro_registration_price, p.pro_renewal_price,
         CASE WHEN p.promotion_active
               AND (p.promotion_starts_at IS NULL OR p.promotion_starts_at <= now())
               AND (p.promotion_ends_at IS NULL OR p.promotion_ends_at >= now())
              THEN p.promotional_price END,
         COALESCE(p.promotion_active, false), t.note
  FROM public.domain_tlds t
  LEFT JOIN public.domain_prices p ON p.tld_id = t.id AND p.currency = COALESCE(_currency, 'BRL') AND p.active
  WHERE t.available
$$;
GRANT EXECUTE ON FUNCTION public.domain_catalog_public(text) TO authenticated, anon;

-- ─── SEED DO CATÁLOGO ───────────────────────────────────────────────────────
DO $seed$
DECLARE
  raw text := 'com:popular:C:6990:8990;com.br:popular:C:5990:5990;net:popular:H:8490:9490;org:popular:H:7490:8490;co:popular:H:14900:17900;info:genericos:N:5490:11900;biz:genericos:N:7990:10900;name:genericos:N:5990:7990;pro:genericos:N:7990:11900;mobi:genericos:N:9900:13900;me:genericos:N:12900:16900;xyz:genericos:N:4990:9900;site:genericos:N:6990:17900;website:genericos:N:5990:15900;space:genericos:N:4990:13900;world:genericos:N:5990:19900;live:genericos:N:5990:15900;life:genericos:N:5990:17900;club:genericos:N:6990:12900;net.br:br:H:5990:5990;org.br:br:H:5990:5990;blog.br:br:N:5990:5990;dev.br:br:N:5990:5990;app.br:br:N:5990:5990;tech.br:br:N:5990:5990;art.br:br:N:5990:5990;eco.br:br:N:5990:5990;srv.br:br:N:5990:5990;ind.br:br:N:5990:5990;agr.br:br:N:5990:5990;esp.br:br:N:5990:5990;etc.br:br:N:5990:5990;far.br:br:N:5990:5990;imb.br:br:N:5990:5990;tur.br:br:N:5990:5990;vet.br:br:N:5990:5990;adv.br:br:N:5990:5990;arq.br:br:N:5990:5990;eng.br:br:N:5990:5990;med.br:br:N:5990:5990;psi.br:br:N:5990:5990;app:tecnologia:H:9900:9900;dev:tecnologia:H:8900:8900;ai:tecnologia:H:49900:49900;tech:tecnologia:N:12900:24900;software:tecnologia:N:13900:17900;cloud:tecnologia:N:9900:12900;digital:tecnologia:N:6990:19900;systems:tecnologia:N:9900:13900;computer:tecnologia:N:9900:13900;network:tecnologia:N:9900:13900;io:tecnologia:H:29900:32900;codes:tecnologia:N:9900:29900;host:tecnologia:N:39900:49900;company:negocios:N:5990:9900;business:negocios:N:4990:7990;agency:negocios:N:6990:15900;consulting:negocios:N:13900:17900;services:negocios:N:6990:17900;management:negocios:N:9900:13900;solutions:negocios:N:6990:13900;marketing:negocios:N:13900:17900;finance:negocios:N:13900:29900;capital:negocios:N:13900:29900;ventures:negocios:N:13900:29900;group:negocios:N:5990:9900;enterprises:negocios:N:9900:19900;shop:comercio:N:8900:21900;store:comercio:N:8900:29900;online:comercio:N:6990:21900;market:comercio:N:9900:19900;shopping:comercio:N:13900:19900;sale:comercio:N:6990:19900;deals:comercio:N:6990:19900;boutique:comercio:N:6990:17900;gifts:comercio:N:6990:17900;design:criatividade:N:19900:24900;studio:criatividade:N:13900:17900;art:criatividade:N:4990:9900;media:criatividade:N:13900:19900;photo:criatividade:N:13900:17900;photography:criatividade:N:9900:15900;video:criatividade:N:13900:17900;social:criatividade:N:13900:19900;gallery:criatividade:N:9900:13900;ink:criatividade:N:13900:17900;style:criatividade:N:13900:19900;education:educacao:N:9900:13900;school:educacao:N:13900:17900;academy:educacao:N:13900:24900;training:educacao:N:13900:19900;study:educacao:N:9900:15900;college:educacao:N:29900:34900;courses:educacao:N:19900:24900;institute:educacao:N:9900:15900;health:saude:N:29900:34900;care:saude:N:13900:19900;clinic:saude:N:13900:24900;doctor:saude:N:39900:49900;dental:saude:N:29900:34900;medical:saude:N:29900:34900;fit:saude:N:13900:19900;yoga:saude:N:13900:19900;restaurant:alimentacao:N:29900:34900;cafe:alimentacao:N:13900:19900;bar:alimentacao:N:29900:34900;food:alimentacao:N:29900:34900;menu:alimentacao:N:19900:24900;kitchen:alimentacao:N:13900:19900;coffee:alimentacao:N:13900:19900;pizza:alimentacao:N:29900:34900;wine:alimentacao:N:13900:19900;travel:viagem:N:49900:54900;tours:viagem:N:19900:24900;holiday:viagem:N:19900:24900;vacations:viagem:N:13900:19900;hotel:viagem:N:29900:34900;flights:viagem:N:13900:19900;cruises:viagem:N:29900:34900;sport:esportes:N:29900:34900;soccer:esportes:N:9900:13900;golf:esportes:N:19900:24900;run:esportes:N:9900:13900;fitness:esportes:N:13900:19900;team:esportes:N:13900:19900;bike:esportes:N:13900:19900;plumbing:servicos:N:29900:34900;construction:servicos:N:13900:19900;cleaning:servicos:N:13900:19900;repair:servicos:N:13900:19900;legal:servicos:N:29900:34900;realestate:servicos:N:39900:44900;properties:servicos:N:13900:19900;immo:servicos:N:13900:19900;events:servicos:N:13900:19900;church:servicos:N:13900:19900;pet:servicos:N:29900:34900;dog:servicos:N:19900:24900';
  item text; f text[]; v_tld text; v_cat text; v_prio text; v_reg int; v_ren int;
  v_br boolean; v_id uuid;
BEGIN
  FOREACH item IN ARRAY string_to_array(raw, ';') LOOP
    f := string_to_array(item, ':');
    v_tld := f[1]; v_cat := f[2];
    v_prio := CASE f[3] WHEN 'C' THEN 'CRITICAL' WHEN 'H' THEN 'HIGH' ELSE 'NORMAL' END;
    v_reg := f[4]::int; v_ren := f[5]::int;
    v_br := v_tld LIKE '%.br';

    INSERT INTO public.domain_tlds (
      tld, normalized_tld, category, country_code, registry, provider, priority,
      featured_tld, supports_transfer, requires_document, requires_local_presence,
      maximum_registration_years, note)
    VALUES (
      v_tld, v_tld, v_cat, CASE WHEN v_br THEN 'BR' END,
      CASE WHEN v_br THEN 'Registro.br' END, CASE WHEN v_br THEN 'br' ELSE 'generic' END,
      v_prio, v_tld IN ('com','com.br','net','org','app','dev','ai','co'),
      NOT v_br, v_br, v_br, CASE WHEN v_br THEN 10 ELSE 10 END,
      CASE WHEN v_br THEN 'Exige CPF ou CNPJ válido (Registro.br).' END)
    ON CONFLICT (tld) DO UPDATE SET
      category = EXCLUDED.category, priority = EXCLUDED.priority,
      featured_tld = EXCLUDED.featured_tld, updated_at = now()
    RETURNING id INTO v_id;

    INSERT INTO public.domain_prices (
      tld_id, provider, currency, nexora_registration_price, nexora_renewal_price,
      pro_registration_price, pro_renewal_price, minimum_margin)
    VALUES (v_id, CASE WHEN v_br THEN 'br' ELSE 'generic' END, 'BRL',
      v_reg, v_ren, (v_reg * 85 / 100 / 10) * 10, v_ren, 500)
    ON CONFLICT (tld_id, currency) DO NOTHING;
  END LOOP;
END
$seed$;