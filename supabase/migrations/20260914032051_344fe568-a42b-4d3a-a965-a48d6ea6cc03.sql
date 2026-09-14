-- ============ CATÁLOGO CENTRAL DE OPERAÇÕES ============
CREATE TABLE IF NOT EXISTS public.credit_operation_types (
  code text PRIMARY KEY,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'ai',
  cost integer NOT NULL CHECK (cost >= 0),
  min_cost integer,
  max_cost integer,
  active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.credit_operation_types TO authenticated;
GRANT ALL ON public.credit_operation_types TO service_role;
ALTER TABLE public.credit_operation_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "credit_op_types_read" ON public.credit_operation_types
  FOR SELECT TO authenticated USING (true);

-- ============ LOTES DE CRÉDITO ============
CREATE TABLE IF NOT EXISTS public.credit_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('free','purchased','admin','bonus')),
  amount integer NOT NULL CHECK (amount > 0),
  remaining integer NOT NULL CHECK (remaining >= 0),
  cycle_key text,
  expires_at timestamptz,
  external_ref text,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS credit_grants_cycle_uniq
  ON public.credit_grants (user_id, source, cycle_key) WHERE cycle_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS credit_grants_external_uniq
  ON public.credit_grants (source, external_ref) WHERE external_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS credit_grants_user_idx ON public.credit_grants (user_id, source, expires_at);
GRANT SELECT ON public.credit_grants TO authenticated;
GRANT ALL ON public.credit_grants TO service_role;
ALTER TABLE public.credit_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "credit_grants_own_read" ON public.credit_grants
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- ============ OPERAÇÕES ============
CREATE TABLE IF NOT EXISTS public.credit_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  operation_code text NOT NULL,
  project_id uuid,
  cost integer NOT NULL CHECK (cost >= 0),
  consumed_amount integer NOT NULL DEFAULT 0,
  released_amount integer NOT NULL DEFAULT 0,
  state text NOT NULL DEFAULT 'RESERVED'
    CHECK (state IN ('PENDING','RESERVED','PROCESSING','CONSUMED','RELEASED','FAILED')),
  idempotency_key text NOT NULL,
  correlation_id text,
  ai_reference text,
  allocation jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  reserved_at timestamptz,
  expires_at timestamptz,
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS credit_operations_idem_uniq ON public.credit_operations (idempotency_key);
CREATE INDEX IF NOT EXISTS credit_operations_user_idx ON public.credit_operations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS credit_operations_state_idx ON public.credit_operations (state, expires_at);
CREATE INDEX IF NOT EXISTS credit_operations_code_idx ON public.credit_operations (operation_code, created_at DESC);
CREATE INDEX IF NOT EXISTS credit_operations_project_idx ON public.credit_operations (project_id);
GRANT SELECT ON public.credit_operations TO authenticated;
GRANT ALL ON public.credit_operations TO service_role;
ALTER TABLE public.credit_operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "credit_operations_own_read" ON public.credit_operations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- ============ CARTEIRA E HISTÓRICO EXISTENTES ============
ALTER TABLE public.nexora_credits
  ADD COLUMN IF NOT EXISTS reserved_balance integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS free_cycle_key text,
  ADD COLUMN IF NOT EXISTS paid_cycle_key text;

ALTER TABLE public.nexora_credit_ledger
  ADD COLUMN IF NOT EXISTS entry_type text,
  ADD COLUMN IF NOT EXISTS balance_before integer,
  ADD COLUMN IF NOT EXISTS balance_after integer,
  ADD COLUMN IF NOT EXISTS free_delta integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS purchased_delta integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS operation_id uuid,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS external_ref text,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS nexora_credit_ledger_op_idx ON public.nexora_credit_ledger (operation_id);
CREATE INDEX IF NOT EXISTS nexora_credit_ledger_user_created_idx ON public.nexora_credit_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS nexora_credit_ledger_type_idx ON public.nexora_credit_ledger (entry_type, created_at DESC);

-- ============ CUSTOS INICIAIS ============
INSERT INTO public.credit_operation_types (code, name, category, cost, min_cost, max_cost) VALUES
  ('ai.question','Pergunta simples para IA','ai',1,1,1),
  ('text.small_edit','Pequena alteração de texto','edit',2,2,2),
  ('project.simple_change','Alteração simples no projeto','edit',3,3,3),
  ('visual.simple_change','Alteração visual simples','visual',4,3,5),
  ('component.generate','Gerar componente','generation',5,5,5),
  ('section.generate','Gerar seção','generation',5,5,5),
  ('code.analyze','Analisar código','code',10,5,15),
  ('bug.fix_simple','Corrigir bug simples','code',5,5,5),
  ('project.structural_change','Alteração estrutural','edit',8,5,10),
  ('code.refactor','Refatorar código','code',20,10,30),
  ('page.create','Criar página','generation',20,15,25),
  ('image.generate','Gerar imagem dentro do projeto','media',15,10,20),
  ('ai.complex_change','Alteração complexa com IA','ai',28,15,40),
  ('bug.fix_complex','Corrigir bug complexo','code',22,15,30),
  ('landing.create','Criar landing page completa','generation',32,25,40),
  ('site.create','Criar site completo','generation',55,40,70),
  ('dashboard.create','Criar dashboard','generation',60,40,80),
  ('application.create','Criar aplicação','generation',100,60,150),
  ('system.create','Criar sistema complexo','generation',175,100,250)
ON CONFLICT (code) DO NOTHING;

-- ============ FUNÇÕES DO MOTOR ============
CREATE OR REPLACE FUNCTION public.credit_now_brt() RETURNS timestamptz
LANGUAGE sql STABLE AS $$ SELECT now() $$;

CREATE OR REPLACE FUNCTION public.credit_wallet_sync(_user_id uuid)
RETURNS public.nexora_credits
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _free int; _paid int; _reserved int; _row public.nexora_credits;
BEGIN
  SELECT COALESCE(SUM(remaining),0) INTO _free FROM public.credit_grants
    WHERE user_id=_user_id AND source='free' AND (expires_at IS NULL OR expires_at > now());
  SELECT COALESCE(SUM(remaining),0) INTO _paid FROM public.credit_grants
    WHERE user_id=_user_id AND source <> 'free' AND (expires_at IS NULL OR expires_at > now());
  SELECT COALESCE(SUM(cost - consumed_amount - released_amount),0) INTO _reserved
    FROM public.credit_operations WHERE user_id=_user_id AND state IN ('RESERVED','PROCESSING');
  UPDATE public.nexora_credits
     SET daily_balance=_free, bonus_balance=_paid, reserved_balance=GREATEST(_reserved,0), updated_at=now()
   WHERE user_id=_user_id
  RETURNING * INTO _row;
  RETURN _row;
END $$;

CREATE OR REPLACE FUNCTION public.credit_wallet_ensure(_user_id uuid)
RETURNS public.nexora_credits
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _plan text; _cycle text; _amount int; _expires timestamptz; _grant_id uuid;
  _local timestamp; _row public.nexora_credits; _is_pro boolean;
BEGIN
  INSERT INTO public.nexora_credits (user_id) VALUES (_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT public.nexora_effective_plan(_user_id) INTO _plan;
  _is_pro := COALESCE(_plan,'free') <> 'free';
  _local := (now() AT TIME ZONE 'America/Sao_Paulo');

  IF _is_pro THEN
    _cycle := 'pro:' || to_char(_local,'YYYY-MM');
    _amount := 1000;
    _expires := ((date_trunc('month', _local) + interval '1 month') AT TIME ZONE 'America/Sao_Paulo');
  ELSE
    _cycle := 'free:' || to_char(_local,'YYYY-MM-DD');
    _amount := 100;
    _expires := ((date_trunc('day', _local) + interval '1 day') AT TIME ZONE 'America/Sao_Paulo');
  END IF;

  -- créditos gratuitos do ciclo anterior não acumulam
  UPDATE public.credit_grants SET remaining=0, updated_at=now()
   WHERE user_id=_user_id AND source='free' AND remaining > 0
     AND expires_at IS NOT NULL AND expires_at <= now();

  INSERT INTO public.credit_grants (user_id, source, amount, remaining, cycle_key, expires_at, reason)
  VALUES (_user_id,'free',_amount,_amount,_cycle,_expires, CASE WHEN _is_pro THEN 'pro_monthly_grant' ELSE 'free_daily_grant' END)
  ON CONFLICT (user_id, source, cycle_key) DO NOTHING
  RETURNING id INTO _grant_id;

  IF _grant_id IS NOT NULL THEN
    INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, entry_type, free_delta, reason, metadata)
    VALUES (_user_id, _amount, 'grant',
            CASE WHEN _is_pro THEN 'Créditos Pro do mês' ELSE 'Créditos gratuitos do dia' END,
            'GRANT', _amount, _cycle, jsonb_build_object('cycle',_cycle,'plan',COALESCE(_plan,'free')));
  END IF;

  UPDATE public.nexora_credits
     SET daily_reset_at=_expires,
         free_cycle_key = CASE WHEN _is_pro THEN free_cycle_key ELSE _cycle END,
         paid_cycle_key = CASE WHEN _is_pro THEN _cycle ELSE paid_cycle_key END
   WHERE user_id=_user_id;

  _row := public.credit_wallet_sync(_user_id);
  RETURN _row;
END $$;

CREATE OR REPLACE FUNCTION public.credit_reserve(
  _user_id uuid, _code text, _idempotency_key text,
  _project_id uuid DEFAULT NULL, _correlation_id text DEFAULT NULL,
  _ai_reference text DEFAULT NULL, _metadata jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _op public.credit_operations; _t public.credit_operation_types;
  _w public.nexora_credits; _cost int; _need int; _take int;
  _g record; _alloc jsonb := '[]'::jsonb; _unlimited boolean; _available int;
BEGIN
  SELECT * INTO _op FROM public.credit_operations WHERE idempotency_key=_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', _op.state <> 'FAILED', 'duplicate', true,
      'operationId', _op.id, 'cost', _op.cost, 'state', _op.state);
  END IF;

  SELECT * INTO _t FROM public.credit_operation_types WHERE code=_code AND active;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNKNOWN_OPERATION', 'operation', _code);
  END IF;
  _cost := _t.cost;

  PERFORM public.credit_wallet_ensure(_user_id);
  SELECT * INTO _w FROM public.nexora_credits WHERE user_id=_user_id FOR UPDATE;
  _unlimited := COALESCE(public.nexora_is_unlimited(_user_id), false);
  _available := COALESCE(_w.daily_balance,0) + COALESCE(_w.bonus_balance,0);

  IF NOT _unlimited AND _available < _cost THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_CREDITS', 'cost', _cost,
      'balance', _available, 'free', _w.daily_balance, 'purchased', _w.bonus_balance,
      'nextResetAt', _w.daily_reset_at);
  END IF;

  IF NOT _unlimited THEN
    _need := _cost;
    FOR _g IN
      SELECT id, remaining FROM public.credit_grants
       WHERE user_id=_user_id AND remaining > 0 AND (expires_at IS NULL OR expires_at > now())
       ORDER BY (source <> 'free'), expires_at NULLS LAST, created_at
       FOR UPDATE
    LOOP
      EXIT WHEN _need <= 0;
      _take := LEAST(_need, _g.remaining);
      UPDATE public.credit_grants SET remaining = remaining - _take, updated_at=now() WHERE id=_g.id;
      _alloc := _alloc || jsonb_build_object('grantId', _g.id, 'amount', _take);
      _need := _need - _take;
    END LOOP;
    IF _need > 0 THEN
      RAISE EXCEPTION 'INSUFFICIENT_CREDITS';
    END IF;
  END IF;

  INSERT INTO public.credit_operations (
    user_id, operation_code, project_id, cost, state, idempotency_key,
    correlation_id, ai_reference, allocation, metadata, reserved_at, expires_at)
  VALUES (_user_id, _code, _project_id, CASE WHEN _unlimited THEN 0 ELSE _cost END, 'RESERVED',
    _idempotency_key, _correlation_id, _ai_reference, _alloc,
    COALESCE(_metadata,'{}'::jsonb) || jsonb_build_object('unlimited',_unlimited,'listedCost',_cost),
    now(), now() + interval '20 minutes')
  RETURNING * INTO _op;

  INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, project_id,
    entry_type, balance_before, balance_after, operation_id, idempotency_key, reason, metadata)
  VALUES (_user_id, -_op.cost, 'reserve', _t.name, _project_id, 'RESERVE',
    _available, _available - _op.cost, _op.id, _idempotency_key, _code,
    jsonb_build_object('allocation',_alloc));

  PERFORM public.credit_wallet_sync(_user_id);
  RETURN jsonb_build_object('ok', true, 'operationId', _op.id, 'cost', _op.cost,
    'state','RESERVED','unlimited',_unlimited,'balanceAfter', _available - _op.cost);
END $$;

CREATE OR REPLACE FUNCTION public.credit_confirm(
  _operation_id uuid, _actual_cost integer DEFAULT NULL, _ai_reference text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _op public.credit_operations; _final int; _refund int; _item jsonb; _back int;
BEGIN
  SELECT * INTO _op FROM public.credit_operations WHERE id=_operation_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code','OPERATION_NOT_FOUND'); END IF;
  IF _op.state = 'CONSUMED' THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'consumed', _op.consumed_amount);
  END IF;
  IF _op.state NOT IN ('RESERVED','PROCESSING') THEN
    RETURN jsonb_build_object('ok', false, 'code','INVALID_STATE','state',_op.state);
  END IF;

  _final := LEAST(GREATEST(COALESCE(_actual_cost, _op.cost), 0), _op.cost);
  _refund := _op.cost - _final;

  IF _refund > 0 THEN
    FOR _item IN SELECT * FROM jsonb_array_elements(_op.allocation) LOOP
      EXIT WHEN _refund <= 0;
      _back := LEAST(_refund, (_item->>'amount')::int);
      UPDATE public.credit_grants SET remaining = remaining + _back, updated_at=now()
       WHERE id = (_item->>'grantId')::uuid AND (expires_at IS NULL OR expires_at > now());
      _refund := _refund - _back;
    END LOOP;
  END IF;

  UPDATE public.credit_operations
     SET state='CONSUMED', consumed_amount=_final,
         released_amount = _op.cost - _final,
         ai_reference = COALESCE(_ai_reference, ai_reference),
         settled_at=now(), updated_at=now()
   WHERE id=_operation_id;

  INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, project_id,
    entry_type, operation_id, idempotency_key, reason, metadata)
  VALUES (_op.user_id, 0, 'consume', 'Consumo confirmado', _op.project_id, 'CONSUME',
    _op.id, _op.idempotency_key, _op.operation_code,
    jsonb_build_object('consumed',_final,'partialRefund',_op.cost - _final));

  PERFORM public.credit_wallet_sync(_op.user_id);
  RETURN jsonb_build_object('ok', true, 'consumed', _final, 'refunded', _op.cost - _final);
END $$;

CREATE OR REPLACE FUNCTION public.credit_release(
  _operation_id uuid, _reason text DEFAULT 'operation_failed', _amount integer DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _op public.credit_operations; _left int; _item jsonb; _back int; _restored int := 0;
BEGIN
  SELECT * INTO _op FROM public.credit_operations WHERE id=_operation_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code','OPERATION_NOT_FOUND'); END IF;
  IF _op.state IN ('RELEASED','CONSUMED') THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'released', _op.released_amount);
  END IF;

  _left := LEAST(GREATEST(COALESCE(_amount, _op.cost), 0), _op.cost);
  FOR _item IN SELECT * FROM jsonb_array_elements(_op.allocation) LOOP
    EXIT WHEN _left <= 0;
    _back := LEAST(_left, (_item->>'amount')::int);
    UPDATE public.credit_grants SET remaining = remaining + _back, updated_at=now()
     WHERE id = (_item->>'grantId')::uuid AND (expires_at IS NULL OR expires_at > now());
    _left := _left - _back;
    _restored := _restored + _back;
  END LOOP;

  UPDATE public.credit_operations
     SET state='RELEASED', released_amount=_restored,
         consumed_amount = GREATEST(_op.cost - _restored, 0),
         error=_reason, settled_at=now(), updated_at=now()
   WHERE id=_operation_id;

  INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, project_id,
    entry_type, operation_id, idempotency_key, reason, metadata)
  VALUES (_op.user_id, _restored, 'refund', 'Estorno de créditos', _op.project_id,
    CASE WHEN _restored = _op.cost THEN 'RELEASE' ELSE 'REFUND' END,
    _op.id, _op.idempotency_key, _reason, jsonb_build_object('restored',_restored));

  PERFORM public.credit_wallet_sync(_op.user_id);
  RETURN jsonb_build_object('ok', true, 'released', _restored);
END $$;

CREATE OR REPLACE FUNCTION public.credit_grant_purchase(
  _user_id uuid, _amount integer, _external_ref text,
  _description text DEFAULT 'Compra de créditos', _metadata jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _grant_id uuid;
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'code','INVALID_AMOUNT');
  END IF;
  PERFORM public.credit_wallet_ensure(_user_id);
  INSERT INTO public.credit_grants (user_id, source, amount, remaining, external_ref, reason, metadata)
  VALUES (_user_id,'purchased',_amount,_amount,_external_ref,'purchase',COALESCE(_metadata,'{}'::jsonb))
  ON CONFLICT (source, external_ref) DO NOTHING
  RETURNING id INTO _grant_id;

  IF _grant_id IS NULL THEN
    PERFORM public.credit_wallet_sync(_user_id);
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'granted', 0);
  END IF;

  INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description,
    entry_type, purchased_delta, external_ref, reason, metadata)
  VALUES (_user_id, _amount, 'purchase', _description, 'PURCHASE', _amount, _external_ref, 'purchase', COALESCE(_metadata,'{}'::jsonb));

  PERFORM public.credit_wallet_sync(_user_id);
  RETURN jsonb_build_object('ok', true, 'granted', _amount, 'grantId', _grant_id);
END $$;

CREATE OR REPLACE FUNCTION public.credit_admin_adjust(
  _admin_id uuid, _user_id uuid, _delta integer, _reason text, _metadata jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _w public.nexora_credits; _before int; _need int; _g record; _take int; _grant_id uuid;
BEGIN
  IF NOT (public.has_role(_admin_id,'admin') OR public.is_owner(_admin_id)) THEN
    RETURN jsonb_build_object('ok', false, 'code','FORBIDDEN');
  END IF;
  IF _delta = 0 THEN RETURN jsonb_build_object('ok', false, 'code','INVALID_AMOUNT'); END IF;

  PERFORM public.credit_wallet_ensure(_user_id);
  SELECT * INTO _w FROM public.nexora_credits WHERE user_id=_user_id FOR UPDATE;
  _before := COALESCE(_w.daily_balance,0) + COALESCE(_w.bonus_balance,0);

  IF _delta > 0 THEN
    INSERT INTO public.credit_grants (user_id, source, amount, remaining, reason, metadata)
    VALUES (_user_id,'admin',_delta,_delta,COALESCE(_reason,'admin_adjustment'),COALESCE(_metadata,'{}'::jsonb))
    RETURNING id INTO _grant_id;
  ELSE
    _need := -_delta;
    FOR _g IN SELECT id, remaining FROM public.credit_grants
       WHERE user_id=_user_id AND remaining > 0 AND (expires_at IS NULL OR expires_at > now())
       ORDER BY (source <> 'free'), expires_at NULLS LAST, created_at FOR UPDATE
    LOOP
      EXIT WHEN _need <= 0;
      _take := LEAST(_need, _g.remaining);
      UPDATE public.credit_grants SET remaining = remaining - _take, updated_at=now() WHERE id=_g.id;
      _need := _need - _take;
    END LOOP;
  END IF;

  PERFORM public.credit_wallet_sync(_user_id);
  SELECT * INTO _w FROM public.nexora_credits WHERE user_id=_user_id;

  INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description,
    entry_type, balance_before, balance_after, actor_id, reason, metadata)
  VALUES (_user_id, _delta, 'admin', COALESCE(_reason,'Ajuste administrativo'), 'ADMIN_ADJUSTMENT',
    _before, COALESCE(_w.daily_balance,0)+COALESCE(_w.bonus_balance,0), _admin_id,
    COALESCE(_reason,'admin_adjustment'), COALESCE(_metadata,'{}'::jsonb));

  RETURN jsonb_build_object('ok', true, 'balanceBefore', _before,
    'balanceAfter', COALESCE(_w.daily_balance,0)+COALESCE(_w.bonus_balance,0));
END $$;

CREATE OR REPLACE FUNCTION public.credit_expire_reservations(_older_than_minutes integer DEFAULT 20)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _op record; _n int := 0;
BEGIN
  FOR _op IN SELECT id FROM public.credit_operations
     WHERE state IN ('RESERVED','PROCESSING')
       AND COALESCE(expires_at, created_at + (_older_than_minutes || ' minutes')::interval) < now()
     LIMIT 500
  LOOP
    PERFORM public.credit_release(_op.id, 'orphan_reservation');
    _n := _n + 1;
  END LOOP;
  RETURN _n;
END $$;

CREATE OR REPLACE FUNCTION public.credit_reconcile(_user_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _issues jsonb := '[]'::jsonb; _r record;
BEGIN
  FOR _r IN
    SELECT w.user_id, w.daily_balance, w.bonus_balance,
      (SELECT COALESCE(SUM(remaining),0) FROM public.credit_grants g
        WHERE g.user_id=w.user_id AND g.source='free' AND (g.expires_at IS NULL OR g.expires_at > now())) AS free_grants,
      (SELECT COALESCE(SUM(remaining),0) FROM public.credit_grants g
        WHERE g.user_id=w.user_id AND g.source <> 'free' AND (g.expires_at IS NULL OR g.expires_at > now())) AS paid_grants
    FROM public.nexora_credits w
    WHERE (_user_id IS NULL OR w.user_id=_user_id)
    LIMIT 5000
  LOOP
    IF _r.daily_balance <> _r.free_grants OR _r.bonus_balance <> _r.paid_grants THEN
      _issues := _issues || jsonb_build_object('type','WALLET_LEDGER_MISMATCH','userId',_r.user_id,
        'wallet', jsonb_build_object('free',_r.daily_balance,'purchased',_r.bonus_balance),
        'grants', jsonb_build_object('free',_r.free_grants,'purchased',_r.paid_grants));
      PERFORM public.credit_wallet_sync(_r.user_id);
    END IF;
  END LOOP;

  FOR _r IN SELECT id, user_id FROM public.credit_operations
     WHERE state IN ('RESERVED','PROCESSING') AND created_at < now() - interval '2 hours' LIMIT 200
  LOOP
    _issues := _issues || jsonb_build_object('type','ORPHAN_RESERVATION','operationId',_r.id,'userId',_r.user_id);
  END LOOP;

  RETURN jsonb_build_object('ok', jsonb_array_length(_issues) = 0, 'issues', _issues);
END $$;

CREATE OR REPLACE TRIGGER credit_operation_types_touch
  BEFORE UPDATE ON public.credit_operation_types
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE OR REPLACE TRIGGER credit_grants_touch
  BEFORE UPDATE ON public.credit_grants
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();