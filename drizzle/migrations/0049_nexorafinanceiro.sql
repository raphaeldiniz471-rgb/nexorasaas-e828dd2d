CREATE TABLE public.nf_pdf_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  file_path text NOT NULL,
  file_name text NOT NULL,
  total_income numeric NOT NULL DEFAULT 0,
  total_expense numeric NOT NULL DEFAULT 0,
  imported_count int NOT NULL DEFAULT 0,
  found_count int NOT NULL DEFAULT 0,
  category_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.nf_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL CHECK (kind IN ('income','expense')),
  amount numeric NOT NULL CHECK (amount > 0),
  occurred_on date NOT NULL DEFAULT current_date,
  category text NOT NULL DEFAULT 'Outros',
  description text,
  report_id uuid REFERENCES public.nf_pdf_reports(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nf_transactions_user_date ON public.nf_transactions(user_id, occurred_on DESC);
CREATE TABLE public.nf_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
CREATE TABLE public.nf_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  display_name text,
  currency text NOT NULL DEFAULT 'BRL',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nf_pdf_reports, public.nf_transactions, public.nf_categories, public.nf_settings TO authenticated;
GRANT ALL ON public.nf_pdf_reports, public.nf_transactions, public.nf_categories, public.nf_settings TO service_role;
ALTER TABLE public.nf_pdf_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nf_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nf_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nf_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own" ON public.nf_pdf_reports FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON public.nf_transactions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON public.nf_categories FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON public.nf_settings FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
