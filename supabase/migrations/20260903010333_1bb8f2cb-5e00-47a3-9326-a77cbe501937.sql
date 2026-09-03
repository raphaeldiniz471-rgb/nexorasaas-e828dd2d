-- Meus Domínios: ciclo de vida completo (registro, renovação, DNS, SSL, transferência)
ALTER TABLE public.custom_domains
  ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'external',
  ADD COLUMN IF NOT EXISTS registered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS dns_mode TEXT NOT NULL DEFAULT 'external',
  ADD COLUMN IF NOT EXISTS nameservers JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS registrant JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS transfer_status TEXT;

CREATE TABLE IF NOT EXISTS public.domain_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  domain TEXT NOT NULL,
  tld TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'registration',
  years INT NOT NULL DEFAULT 1,
  amount_cents INT NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'BRL',
  status TEXT NOT NULL DEFAULT 'PENDING_REGISTRATION',
  provider TEXT NOT NULL DEFAULT 'nexora',
  provider_reference TEXT,
  idempotency_key TEXT NOT NULL,
  registrant JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_code TEXT,
  domain_id UUID REFERENCES public.custom_domains(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS domain_orders_idem_idx ON public.domain_orders (user_id, idempotency_key);
CREATE INDEX IF NOT EXISTS domain_orders_user_idx ON public.domain_orders (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.domain_orders TO authenticated;
GRANT ALL ON public.domain_orders TO service_role;
ALTER TABLE public.domain_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "domain_orders_own" ON public.domain_orders FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.domain_dns_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  domain_id UUID NOT NULL REFERENCES public.custom_domains(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '@',
  value TEXT NOT NULL,
  ttl INT NOT NULL DEFAULT 3600,
  priority INT,
  managed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS domain_dns_domain_idx ON public.domain_dns_records (domain_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.domain_dns_records TO authenticated;
GRANT ALL ON public.domain_dns_records TO service_role;
ALTER TABLE public.domain_dns_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "domain_dns_own" ON public.domain_dns_records FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);