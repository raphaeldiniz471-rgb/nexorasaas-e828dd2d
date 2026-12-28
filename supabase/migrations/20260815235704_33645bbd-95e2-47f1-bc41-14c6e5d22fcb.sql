
-- role
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='app_role' AND e.enumlabel='admin_affiliate') THEN
    ALTER TYPE public.app_role ADD VALUE 'admin_affiliate';
  END IF;
END $$;

CREATE TYPE public.affiliate_conversion_status AS ENUM
  ('SUBMITTED','AI_REVIEW','PENDING_OWNER_REVIEW','APPROVED','REJECTED','DUPLICATE','FRAUD_REVIEW','PAID_OUT');

CREATE TYPE public.payout_status AS ENUM ('REQUESTED','PROCESSING','PAID','REJECTED');

CREATE TABLE public.affiliate_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  display_name text,
  commission_rate numeric NOT NULL DEFAULT 0.50,
  active boolean NOT NULL DEFAULT true,
  suspended boolean NOT NULL DEFAULT false,
  under_review boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliate_admins TO authenticated;
GRANT ALL ON public.affiliate_admins TO service_role;
ALTER TABLE public.affiliate_admins ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.affiliate_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliate_admins(id) ON DELETE CASCADE,
  customer_reference text NOT NULL,
  plan_id text NOT NULL DEFAULT 'pro',
  sale_amount_cents integer NOT NULL DEFAULT 2990,
  commission_amount_cents integer NOT NULL DEFAULT 0,
  transaction_id text,
  matched_transaction_id text,
  transaction_match boolean NOT NULL DEFAULT false,
  status public.affiliate_conversion_status NOT NULL DEFAULT 'SUBMITTED',
  period text NOT NULL DEFAULT to_char(now(),'YYYY-MM'),
  conversion_date date NOT NULL DEFAULT current_date,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  rejected_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_aff_conv_affiliate ON public.affiliate_conversions(affiliate_id);
CREATE UNIQUE INDEX idx_aff_conv_txn ON public.affiliate_conversions(matched_transaction_id) WHERE matched_transaction_id IS NOT NULL;
GRANT SELECT ON public.affiliate_conversions TO authenticated;
GRANT ALL ON public.affiliate_conversions TO service_role;
ALTER TABLE public.affiliate_conversions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.conversion_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversion_id uuid NOT NULL REFERENCES public.affiliate_conversions(id) ON DELETE CASCADE,
  affiliate_id uuid NOT NULL REFERENCES public.affiliate_admins(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  file_hash_sha256 text NOT NULL UNIQUE,
  ocr_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  ai_analysis jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence_score numeric NOT NULL DEFAULT 0,
  duplicate_check jsonb NOT NULL DEFAULT '{}'::jsonb,
  transaction_match boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.conversion_proofs TO authenticated;
GRANT ALL ON public.conversion_proofs TO service_role;
ALTER TABLE public.conversion_proofs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.commission_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliate_admins(id) ON DELETE CASCADE,
  conversion_id uuid REFERENCES public.affiliate_conversions(id) ON DELETE SET NULL,
  type text NOT NULL,
  amount_cents integer NOT NULL,
  reference_id text,
  period text NOT NULL DEFAULT to_char(now(),'YYYY-MM'),
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_ledger_affiliate ON public.commission_ledger(affiliate_id);
GRANT SELECT ON public.commission_ledger TO authenticated;
GRANT ALL ON public.commission_ledger TO service_role;
ALTER TABLE public.commission_ledger ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliate_admins(id) ON DELETE CASCADE,
  amount_cents integer NOT NULL,
  period text NOT NULL DEFAULT to_char(now(),'YYYY-MM'),
  status public.payout_status NOT NULL DEFAULT 'REQUESTED',
  ledger_reference uuid,
  requested_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payout_requests TO authenticated;
GRANT ALL ON public.payout_requests TO service_role;
ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.affiliate_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid REFERENCES public.affiliate_admins(id) ON DELETE SET NULL,
  actor_id uuid,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliate_audit_logs TO authenticated;
GRANT ALL ON public.affiliate_audit_logs TO service_role;
ALTER TABLE public.affiliate_audit_logs ENABLE ROW LEVEL SECURITY;

-- helpers
CREATE OR REPLACE FUNCTION public.current_affiliate_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.affiliate_admins WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_affiliate_owner(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'owner'::public.app_role) OR public.has_role(_user_id, 'admin'::public.app_role);
$$;

-- policies (read-only for affiliates; all writes via service role)
CREATE POLICY aff_admins_self ON public.affiliate_admins FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_affiliate_owner(auth.uid()));

CREATE POLICY aff_conv_self ON public.affiliate_conversions FOR SELECT TO authenticated
  USING (affiliate_id = public.current_affiliate_id() OR public.is_affiliate_owner(auth.uid()));

CREATE POLICY aff_proof_self ON public.conversion_proofs FOR SELECT TO authenticated
  USING (affiliate_id = public.current_affiliate_id() OR public.is_affiliate_owner(auth.uid()));

CREATE POLICY aff_ledger_self ON public.commission_ledger FOR SELECT TO authenticated
  USING (affiliate_id = public.current_affiliate_id() OR public.is_affiliate_owner(auth.uid()));

CREATE POLICY aff_payout_self ON public.payout_requests FOR SELECT TO authenticated
  USING (affiliate_id = public.current_affiliate_id() OR public.is_affiliate_owner(auth.uid()));

CREATE POLICY aff_audit_self ON public.affiliate_audit_logs FOR SELECT TO authenticated
  USING (affiliate_id = public.current_affiliate_id() OR public.is_affiliate_owner(auth.uid()));

-- updated_at triggers
CREATE TRIGGER trg_aff_admins_upd BEFORE UPDATE ON public.affiliate_admins FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_aff_conv_upd BEFORE UPDATE ON public.affiliate_conversions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- immutability of ledger
CREATE OR REPLACE FUNCTION public.commission_ledger_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'COMMISSION_LEDGER_IMMUTABLE';
END; $$;
CREATE TRIGGER trg_ledger_no_update BEFORE UPDATE OR DELETE ON public.commission_ledger
  FOR EACH ROW EXECUTE FUNCTION public.commission_ledger_immutable();

-- balance derived from ledger
CREATE OR REPLACE FUNCTION public.affiliate_balance(_affiliate_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'approved_cents', COALESCE(SUM(amount_cents) FILTER (WHERE type='SALE_APPROVED'),0),
    'paid_cents', COALESCE(-SUM(amount_cents) FILTER (WHERE type='PAYOUT_PAID'),0),
    'reserved_cents', COALESCE(-SUM(amount_cents) FILTER (WHERE type='PAYOUT_RESERVED'),0),
    'available_cents', COALESCE(SUM(amount_cents),0)
  ) FROM public.commission_ledger WHERE affiliate_id = _affiliate_id;
$$;
