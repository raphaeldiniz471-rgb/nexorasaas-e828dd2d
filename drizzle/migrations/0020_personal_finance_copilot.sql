ALTER TABLE public.financial_accounts
  ADD COLUMN IF NOT EXISTS holder_name text,
  ADD COLUMN IF NOT EXISTS initial_balance numeric(14,2),
  ADD COLUMN IF NOT EXISTS initial_balance_date date,
  ADD COLUMN IF NOT EXISTS balance_source text NOT NULL DEFAULT 'open_finance',
  ADD COLUMN IF NOT EXISTS yield_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS yield_type text,
  ADD COLUMN IF NOT EXISTS cdi_percentage numeric(7,2),
  ADD COLUMN IF NOT EXISTS fixed_rate numeric(7,4),
  ADD COLUMN IF NOT EXISTS yield_note text,
  ADD COLUMN IF NOT EXISTS last_calculated_at timestamptz;

ALTER TABLE public.financial_transactions
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS recurrence text,
  ADD COLUMN IF NOT EXISTS transfer_account_id uuid;

CREATE INDEX IF NOT EXISTS financial_transactions_user_account_date_idx
  ON public.financial_transactions (user_id, account_id, transaction_date);

CREATE TABLE IF NOT EXISTS public.financial_rate_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_code text NOT NULL,
  reference_date date NOT NULL,
  daily_rate numeric(12,8) NOT NULL,
  annual_rate numeric(10,4),
  source text NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rate_code, reference_date)
);
GRANT SELECT ON public.financial_rate_history TO authenticated;
GRANT ALL ON public.financial_rate_history TO service_role;
ALTER TABLE public.financial_rate_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read reference rates" ON public.financial_rate_history
  FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.financial_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  account_id uuid NOT NULL REFERENCES public.financial_accounts(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  balance numeric(14,2) NOT NULL,
  yield_accrued numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, snapshot_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_snapshots TO authenticated;
GRANT ALL ON public.financial_snapshots TO service_role;
ALTER TABLE public.financial_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own snapshots" ON public.financial_snapshots
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

INSERT INTO public.financial_categories (slug, name, is_default)
SELECT v.slug, v.name, true FROM (VALUES ('investimentos','Investimentos'),('salario','Salário'),('freelance','Freelance')) v(slug,name)
WHERE NOT EXISTS (SELECT 1 FROM public.financial_categories c WHERE c.user_id IS NULL AND c.slug = v.slug);