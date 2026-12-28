-- NEXORA FINANCE AI — núcleo de dados
CREATE TABLE public.financial_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  provider TEXT NOT NULL DEFAULT 'pluggy',
  provider_item_id TEXT,
  institution_name TEXT NOT NULL DEFAULT 'Instituição financeira',
  institution_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  consent_granted_at TIMESTAMPTZ,
  consent_scopes TEXT[] NOT NULL DEFAULT '{}',
  last_synced_at TIMESTAMPTZ,
  last_error TEXT,
  sync_attempts INTEGER NOT NULL DEFAULT 0,
  revoked_at TIMESTAMPTZ,
  secret_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_connections_provider_item_uq
  ON public.financial_connections (user_id, provider, provider_item_id)
  WHERE provider_item_id IS NOT NULL;
CREATE INDEX financial_connections_user_idx ON public.financial_connections (user_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_connections TO authenticated;
GRANT ALL ON public.financial_connections TO service_role;
ALTER TABLE public.financial_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own connections" ON public.financial_connections FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  connection_id UUID REFERENCES public.financial_connections(id) ON DELETE CASCADE,
  external_account_id TEXT,
  institution_name TEXT,
  name TEXT NOT NULL DEFAULT 'Conta',
  kind TEXT NOT NULL DEFAULT 'checking',
  currency TEXT NOT NULL DEFAULT 'BRL',
  masked_number TEXT,
  balance NUMERIC(14,2),
  balance_updated_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_accounts_external_uq
  ON public.financial_accounts (user_id, external_account_id)
  WHERE external_account_id IS NOT NULL;
CREATE INDEX financial_accounts_user_idx ON public.financial_accounts (user_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_accounts TO authenticated;
GRANT ALL ON public.financial_accounts TO service_role;
ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own accounts" ON public.financial_accounts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  connection_id UUID REFERENCES public.financial_connections(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.financial_accounts(id) ON DELETE SET NULL,
  external_card_id TEXT,
  institution_name TEXT,
  name TEXT NOT NULL DEFAULT 'Cartão',
  kind TEXT NOT NULL DEFAULT 'credit',
  brand TEXT,
  masked_number TEXT,
  credit_limit NUMERIC(14,2),
  available_limit NUMERIC(14,2),
  status TEXT NOT NULL DEFAULT 'active',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_cards_external_uq
  ON public.financial_cards (user_id, external_card_id)
  WHERE external_card_id IS NOT NULL;
CREATE INDEX financial_cards_user_idx ON public.financial_cards (user_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_cards TO authenticated;
GRANT ALL ON public.financial_cards TO service_role;
ALTER TABLE public.financial_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own cards" ON public.financial_cards FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  parent_id UUID REFERENCES public.financial_categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  essential BOOLEAN NOT NULL DEFAULT false,
  color TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_categories_global_slug_uq ON public.financial_categories (slug) WHERE user_id IS NULL;
CREATE UNIQUE INDEX financial_categories_user_slug_uq ON public.financial_categories (user_id, slug) WHERE user_id IS NOT NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_categories TO authenticated;
GRANT ALL ON public.financial_categories TO service_role;
ALTER TABLE public.financial_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read categories" ON public.financial_categories FOR SELECT TO authenticated
  USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "write own categories" ON public.financial_categories FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update own categories" ON public.financial_categories FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete own categories" ON public.financial_categories FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

INSERT INTO public.financial_categories (slug, name, essential, is_default) VALUES
  ('alimentacao','Alimentação',true,true),
  ('transporte','Transporte',true,true),
  ('moradia','Moradia',true,true),
  ('saude','Saúde',true,true),
  ('educacao','Educação',true,true),
  ('lazer','Lazer',false,true),
  ('compras','Compras',false,true),
  ('assinaturas','Assinaturas',false,true),
  ('contas','Contas',true,true),
  ('servicos','Serviços',false,true),
  ('viagens','Viagens',false,true),
  ('transferencias','Transferências',false,true),
  ('impostos','Impostos',true,true),
  ('outros','Outros',false,true);

CREATE TABLE public.financial_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  connection_id UUID REFERENCES public.financial_connections(id) ON DELETE SET NULL,
  account_id UUID REFERENCES public.financial_accounts(id) ON DELETE SET NULL,
  card_id UUID REFERENCES public.financial_cards(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.financial_categories(id) ON DELETE SET NULL,
  subcategory_id UUID REFERENCES public.financial_categories(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'manual',
  external_transaction_id TEXT,
  direction TEXT NOT NULL DEFAULT 'outflow',
  kind TEXT NOT NULL DEFAULT 'other',
  payment_method TEXT,
  amount NUMERIC(14,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BRL',
  description TEXT NOT NULL DEFAULT '',
  merchant TEXT,
  transaction_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted',
  recurring BOOLEAN NOT NULL DEFAULT false,
  category_source TEXT NOT NULL DEFAULT 'auto',
  source TEXT NOT NULL DEFAULT 'sync',
  notes TEXT,
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_transactions_external_uq
  ON public.financial_transactions (user_id, provider, external_transaction_id)
  WHERE external_transaction_id IS NOT NULL;
CREATE INDEX financial_transactions_user_date_idx ON public.financial_transactions (user_id, transaction_date DESC);
CREATE INDEX financial_transactions_category_idx ON public.financial_transactions (user_id, category_id);
CREATE INDEX financial_transactions_account_idx ON public.financial_transactions (user_id, account_id);
CREATE INDEX financial_transactions_status_idx ON public.financial_transactions (user_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_transactions TO authenticated;
GRANT ALL ON public.financial_transactions TO service_role;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own transactions" ON public.financial_transactions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_category_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  pattern TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.financial_categories(id) ON DELETE CASCADE,
  hits INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_category_rules_uq ON public.financial_category_rules (user_id, pattern);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_category_rules TO authenticated;
GRANT ALL ON public.financial_category_rules TO service_role;
ALTER TABLE public.financial_category_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own rules" ON public.financial_category_rules FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  category_id UUID REFERENCES public.financial_categories(id) ON DELETE CASCADE,
  name TEXT,
  amount NUMERIC(14,2) NOT NULL,
  period TEXT NOT NULL DEFAULT 'monthly',
  warn_at INTEGER NOT NULL DEFAULT 70,
  alert_at INTEGER NOT NULL DEFAULT 85,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX financial_budgets_user_idx ON public.financial_budgets (user_id, active);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_budgets TO authenticated;
GRANT ALL ON public.financial_budgets TO service_role;
ALTER TABLE public.financial_budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own budgets" ON public.financial_budgets FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  title TEXT NOT NULL DEFAULT 'Plano para economizar',
  target_amount NUMERIC(14,2) NOT NULL,
  monthly_target NUMERIC(14,2),
  saved_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  deadline DATE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX financial_goals_user_idx ON public.financial_goals (user_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_goals TO authenticated;
GRANT ALL ON public.financial_goals TO service_role;
ALTER TABLE public.financial_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own goals" ON public.financial_goals FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  alert_type TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  transaction_id UUID REFERENCES public.financial_transactions(id) ON DELETE SET NULL,
  budget_id UUID REFERENCES public.financial_budgets(id) ON DELETE SET NULL,
  dedupe_key TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  email_status TEXT NOT NULL DEFAULT 'skipped',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_alerts_dedupe_uq ON public.financial_alerts (user_id, dedupe_key);
CREATE INDEX financial_alerts_user_idx ON public.financial_alerts (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_alerts TO authenticated;
GRANT ALL ON public.financial_alerts TO service_role;
ALTER TABLE public.financial_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own alerts" ON public.financial_alerts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  kind TEXT NOT NULL DEFAULT 'summary',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  confidence TEXT NOT NULL DEFAULT 'hypothesis',
  generated_by TEXT NOT NULL DEFAULT 'deterministic',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX financial_insights_user_idx ON public.financial_insights (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_insights TO authenticated;
GRANT ALL ON public.financial_insights TO service_role;
ALTER TABLE public.financial_insights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own insights" ON public.financial_insights FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_notification_preferences (
  user_id UUID PRIMARY KEY,
  new_transaction BOOLEAN NOT NULL DEFAULT true,
  pix BOOLEAN NOT NULL DEFAULT true,
  unusual_spending BOOLEAN NOT NULL DEFAULT true,
  budget BOOLEAN NOT NULL DEFAULT true,
  recurring BOOLEAN NOT NULL DEFAULT true,
  weekly_summary BOOLEAN NOT NULL DEFAULT true,
  monthly_summary BOOLEAN NOT NULL DEFAULT true,
  goals BOOLEAN NOT NULL DEFAULT true,
  channel_email BOOLEAN NOT NULL DEFAULT true,
  channel_internal BOOLEAN NOT NULL DEFAULT true,
  min_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_notification_preferences TO authenticated;
GRANT ALL ON public.financial_notification_preferences TO service_role;
ALTER TABLE public.financial_notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own preferences" ON public.financial_notification_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.financial_sync_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  connection_id UUID REFERENCES public.financial_connections(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'pluggy',
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_sync_events_event_uq ON public.financial_sync_events (provider, event_id);
CREATE INDEX financial_sync_events_status_idx ON public.financial_sync_events (status, created_at);
GRANT SELECT ON public.financial_sync_events TO authenticated;
GRANT ALL ON public.financial_sync_events TO service_role;
ALTER TABLE public.financial_sync_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sync events" ON public.financial_sync_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'owner'));

CREATE TABLE public.financial_recurring_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workspace_id UUID,
  signature TEXT NOT NULL,
  merchant TEXT,
  description TEXT NOT NULL DEFAULT '',
  category_id UUID REFERENCES public.financial_categories(id) ON DELETE SET NULL,
  average_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  occurrences INTEGER NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL DEFAULT 'monthly',
  first_seen DATE,
  last_seen DATE,
  confidence TEXT NOT NULL DEFAULT 'hypothesis',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX financial_recurring_uq ON public.financial_recurring_transactions (user_id, signature);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_recurring_transactions TO authenticated;
GRANT ALL ON public.financial_recurring_transactions TO service_role;
ALTER TABLE public.financial_recurring_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own recurring" ON public.financial_recurring_transactions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER financial_connections_touch BEFORE UPDATE ON public.financial_connections FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_accounts_touch BEFORE UPDATE ON public.financial_accounts FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_cards_touch BEFORE UPDATE ON public.financial_cards FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_categories_touch BEFORE UPDATE ON public.financial_categories FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_transactions_touch BEFORE UPDATE ON public.financial_transactions FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_category_rules_touch BEFORE UPDATE ON public.financial_category_rules FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_budgets_touch BEFORE UPDATE ON public.financial_budgets FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_goals_touch BEFORE UPDATE ON public.financial_goals FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_alerts_touch BEFORE UPDATE ON public.financial_alerts FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_prefs_touch BEFORE UPDATE ON public.financial_notification_preferences FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_sync_events_touch BEFORE UPDATE ON public.financial_sync_events FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER financial_recurring_touch BEFORE UPDATE ON public.financial_recurring_transactions FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();