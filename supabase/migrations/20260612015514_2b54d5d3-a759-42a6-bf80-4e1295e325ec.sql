
-- Modules catalog
CREATE TABLE public.nexora_health_modules (
  key text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'core',
  status text NOT NULL DEFAULT 'unknown' CHECK (status IN ('healthy','warning','critical','unknown')),
  latency_ms integer,
  last_check_at timestamptz,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_health_modules TO authenticated;
GRANT ALL ON public.nexora_health_modules TO service_role;
ALTER TABLE public.nexora_health_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage modules" ON public.nexora_health_modules FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_health_modules_touch BEFORE UPDATE ON public.nexora_health_modules
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Errors central
CREATE TABLE public.nexora_health_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_key text REFERENCES public.nexora_health_modules(key) ON DELETE SET NULL,
  type text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('low','medium','high','critical')),
  title text NOT NULL,
  message text,
  file_path text,
  function_name text,
  stack text,
  suggested_cause text,
  impact text,
  suggested_fix text,
  auto_fixable boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','investigating','resolved','ignored')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid,
  occurrences integer NOT NULL DEFAULT 1,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_health_errors TO authenticated;
GRANT ALL ON public.nexora_health_errors TO service_role;
ALTER TABLE public.nexora_health_errors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage errors" ON public.nexora_health_errors FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX idx_health_errors_status ON public.nexora_health_errors(status, occurred_at DESC);
CREATE INDEX idx_health_errors_module ON public.nexora_health_errors(module_key);
CREATE TRIGGER trg_health_errors_touch BEFORE UPDATE ON public.nexora_health_errors
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Backups (snapshot pre-fix)
CREATE TABLE public.nexora_health_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  scope text NOT NULL CHECK (scope IN ('error','fix_all','manual')),
  error_id uuid REFERENCES public.nexora_health_errors(id) ON DELETE SET NULL,
  snapshot jsonb NOT NULL,
  note text,
  restored_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_health_backups TO authenticated;
GRANT ALL ON public.nexora_health_backups TO service_role;
ALTER TABLE public.nexora_health_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage backups" ON public.nexora_health_backups FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Permanent fix log
CREATE TABLE public.nexora_health_fix_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  error_id uuid REFERENCES public.nexora_health_errors(id) ON DELETE SET NULL,
  admin_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('fix','fix_all','restore','test','check')),
  backup_id uuid REFERENCES public.nexora_health_backups(id) ON DELETE SET NULL,
  result text NOT NULL CHECK (result IN ('success','failed','partial','skipped')),
  module_key text,
  details jsonb,
  tests jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.nexora_health_fix_log TO authenticated;
GRANT ALL ON public.nexora_health_fix_log TO service_role;
ALTER TABLE public.nexora_health_fix_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read log" ON public.nexora_health_fix_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins insert log" ON public.nexora_health_fix_log FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Seed default modules
INSERT INTO public.nexora_health_modules(key,name,category) VALUES
  ('auth','Login & Cadastro','core'),
  ('database','Banco de Dados','core'),
  ('credits','Sistema de Créditos','billing'),
  ('mercadopago','Mercado Pago','billing'),
  ('subscriptions','Assinaturas','billing'),
  ('site_builder','Criador de Sites IA','product'),
  ('site_publish','Publicação de Sites','product'),
  ('custom_domains','Domínios','product'),
  ('assistant','Assistente Nexora','product'),
  ('ai_gateway','AI Gateway','integration'),
  ('crm','CRM','product'),
  ('agenda','Agenda','product'),
  ('financas','Área Financeira','product'),
  ('webhooks','Webhooks','integration'),
  ('pluggy','Pluggy (Bancos)','integration')
ON CONFLICT (key) DO NOTHING;
