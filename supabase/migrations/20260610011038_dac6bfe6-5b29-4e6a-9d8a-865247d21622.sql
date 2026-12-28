
-- ===== AI Builder =====
CREATE TABLE public.ai_builder_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Novo site',
  current_version_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_builder_projects TO authenticated;
GRANT ALL ON public.ai_builder_projects TO service_role;
ALTER TABLE public.ai_builder_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own projects" ON public.ai_builder_projects FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER tg_aib_projects_upd BEFORE UPDATE ON public.ai_builder_projects
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.ai_builder_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version_number int NOT NULL,
  html text NOT NULL,
  prompt text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_aib_versions_project ON public.ai_builder_versions(project_id, version_number DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_builder_versions TO authenticated;
GRANT ALL ON public.ai_builder_versions TO service_role;
ALTER TABLE public.ai_builder_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own versions" ON public.ai_builder_versions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.ai_builder_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_aib_msgs_project ON public.ai_builder_messages(project_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_builder_messages TO authenticated;
GRANT ALL ON public.ai_builder_messages TO service_role;
ALTER TABLE public.ai_builder_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own messages" ON public.ai_builder_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ===== Créditos =====
CREATE TABLE public.nexora_credits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_balance int NOT NULL DEFAULT 0,
  bonus_balance int NOT NULL DEFAULT 0,
  daily_reset_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_credits TO authenticated;
GRANT ALL ON public.nexora_credits TO service_role;
ALTER TABLE public.nexora_credits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own credits" ON public.nexora_credits FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.nexora_credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delta int NOT NULL,
  kind text NOT NULL,
  description text,
  project_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_ledger_user ON public.nexora_credit_ledger(user_id, created_at DESC);
GRANT SELECT ON public.nexora_credit_ledger TO authenticated;
GRANT ALL ON public.nexora_credit_ledger TO service_role;
ALTER TABLE public.nexora_credit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own ledger" ON public.nexora_credit_ledger FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.nexora_credit_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  credits int NOT NULL,
  price_brl numeric(10,2) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_credit_packages TO authenticated;
GRANT ALL ON public.nexora_credit_packages TO service_role;
ALTER TABLE public.nexora_credit_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read packages" ON public.nexora_credit_packages FOR SELECT TO authenticated USING (active = true);
CREATE POLICY "admin manage packages" ON public.nexora_credit_packages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.nexora_credit_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  package_id uuid REFERENCES public.nexora_credit_packages(id),
  credits int NOT NULL,
  amount numeric(10,2) NOT NULL,
  method text,
  status text NOT NULL DEFAULT 'pending',
  mp_payment_id text UNIQUE,
  mp_preference_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX idx_purch_user ON public.nexora_credit_purchases(user_id, created_at DESC);
GRANT SELECT ON public.nexora_credit_purchases TO authenticated;
GRANT ALL ON public.nexora_credit_purchases TO service_role;
ALTER TABLE public.nexora_credit_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own purchases" ON public.nexora_credit_purchases FOR SELECT TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pro_bonus_granted_at timestamptz;

-- Pacotes default
INSERT INTO public.nexora_credit_packages (name, credits, price_brl, sort_order) VALUES
  ('50 Créditos Nexora', 50, 9.90, 1),
  ('100 Créditos Nexora', 100, 17.90, 2),
  ('250 Créditos Nexora', 250, 39.90, 3),
  ('500 Créditos Nexora', 500, 69.90, 4),
  ('1000 Créditos Nexora', 1000, 119.90, 5);

-- ===== Funções =====
-- Próximo 19:00 BRT a partir de agora
CREATE OR REPLACE FUNCTION public.nexora_next_reset()
RETURNS timestamptz LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN (now() AT TIME ZONE 'America/Sao_Paulo') <
         (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '19 hours')
    THEN ((date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '19 hours') AT TIME ZONE 'America/Sao_Paulo')
    ELSE ((date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day 19 hours') AT TIME ZONE 'America/Sao_Paulo')
  END
$$;

CREATE OR REPLACE FUNCTION public.nexora_ensure_daily(_user_id uuid)
RETURNS public.nexora_credits LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan text;
  v_amount int;
  v_row public.nexora_credits;
BEGIN
  SELECT COALESCE(plan,'free') INTO v_plan FROM public.profiles WHERE id = _user_id;
  v_amount := CASE WHEN v_plan = 'pro' THEN 20 ELSE 10 END;

  INSERT INTO public.nexora_credits(user_id, daily_balance, bonus_balance, daily_reset_at)
  VALUES (_user_id, v_amount, 0, public.nexora_next_reset())
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_row FROM public.nexora_credits WHERE user_id = _user_id;

  IF v_row.daily_reset_at <= now() THEN
    UPDATE public.nexora_credits
       SET daily_balance = v_amount,
           daily_reset_at = public.nexora_next_reset(),
           updated_at = now()
     WHERE user_id = _user_id
    RETURNING * INTO v_row;
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description)
    VALUES (_user_id, v_amount, 'daily_reset', 'Renovação diária ('||v_plan||')');
  END IF;

  RETURN v_row;
END; $$;

CREATE OR REPLACE FUNCTION public.nexora_consume_credits(_user_id uuid, _amount int, _kind text, _description text, _project_id uuid)
RETURNS public.nexora_credits LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row public.nexora_credits;
  v_from_daily int;
  v_from_bonus int;
BEGIN
  v_row := public.nexora_ensure_daily(_user_id);
  IF (v_row.daily_balance + v_row.bonus_balance) < _amount THEN
    RAISE EXCEPTION 'NEXORA_NO_CREDITS' USING ERRCODE = 'P0001';
  END IF;
  v_from_daily := LEAST(v_row.daily_balance, _amount);
  v_from_bonus := _amount - v_from_daily;

  UPDATE public.nexora_credits
     SET daily_balance = daily_balance - v_from_daily,
         bonus_balance = bonus_balance - v_from_bonus,
         updated_at = now()
   WHERE user_id = _user_id
  RETURNING * INTO v_row;

  IF v_from_daily > 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id)
    VALUES (_user_id, -v_from_daily, COALESCE(_kind,'daily_consume'), _description, _project_id);
  END IF;
  IF v_from_bonus > 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id)
    VALUES (_user_id, -v_from_bonus, 'bonus_consume', _description, _project_id);
  END IF;

  RETURN v_row;
END; $$;

CREATE OR REPLACE FUNCTION public.nexora_grant_bonus(_user_id uuid, _amount int, _description text)
RETURNS public.nexora_credits LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.nexora_credits;
BEGIN
  PERFORM public.nexora_ensure_daily(_user_id);
  UPDATE public.nexora_credits
     SET bonus_balance = bonus_balance + _amount,
         updated_at = now()
   WHERE user_id = _user_id
  RETURNING * INTO v_row;
  INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description)
  VALUES (_user_id, _amount, 'bonus_grant', _description);
  RETURN v_row;
END; $$;
