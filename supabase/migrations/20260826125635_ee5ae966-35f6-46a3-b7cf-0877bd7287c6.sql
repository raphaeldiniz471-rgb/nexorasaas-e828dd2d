CREATE TABLE public.nexora_revenue_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  gateway text NOT NULL DEFAULT 'mercadopago',
  kind text NOT NULL DEFAULT 'subscription',
  external_id text NOT NULL,
  amount numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'approved',
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gateway, external_id)
);
GRANT ALL ON public.nexora_revenue_events TO service_role;
ALTER TABLE public.nexora_revenue_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "revenue_owner_read" ON public.nexora_revenue_events FOR SELECT TO authenticated USING (public.is_owner(auth.uid()));
CREATE INDEX idx_nexora_revenue_paid_at ON public.nexora_revenue_events (paid_at DESC);