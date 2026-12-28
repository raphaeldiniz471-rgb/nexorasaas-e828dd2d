
CREATE TABLE public.wa_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'personalizado',
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wa_templates TO authenticated;
GRANT ALL ON public.wa_templates TO service_role;
ALTER TABLE public.wa_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own wa_templates" ON public.wa_templates FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.wa_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.crm_clients(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  product TEXT,
  amount NUMERIC(12,2),
  purchase_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','pendente','enviando','enviado','aguardando','finalizado','erro','cancelado')),
  priority INTEGER NOT NULL DEFAULT 5,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX wa_queue_user_status_idx ON public.wa_queue(user_id, status, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wa_queue TO authenticated;
GRANT ALL ON public.wa_queue TO service_role;
ALTER TABLE public.wa_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own wa_queue" ON public.wa_queue FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.wa_message_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  queue_id UUID REFERENCES public.wa_queue(id) ON DELETE SET NULL,
  template_id UUID REFERENCES public.wa_templates(id) ON DELETE SET NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL DEFAULT 'sent',
  http_code INTEGER,
  request_payload JSONB,
  response_payload JSONB,
  sent_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX wa_message_log_user_idx ON public.wa_message_log(user_id, sent_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wa_message_log TO authenticated;
GRANT ALL ON public.wa_message_log TO service_role;
ALTER TABLE public.wa_message_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own wa_message_log" ON public.wa_message_log FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.wa_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_type TEXT NOT NULL DEFAULT 'manual' CHECK (provider_type IN ('manual','wapi','zapi','evolution','meta_cloud')),
  base_url TEXT,
  instance_id TEXT,
  token TEXT,
  client_token TEXT,
  secret_key TEXT,
  webhook_url TEXT,
  webhook_token TEXT,
  sender_number TEXT,
  timeout_ms INTEGER DEFAULT 15000,
  is_active BOOLEAN NOT NULL DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  last_error TEXT,
  company_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wa_config TO authenticated;
GRANT ALL ON public.wa_config TO service_role;
ALTER TABLE public.wa_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own wa_config" ON public.wa_config FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER wa_templates_touch BEFORE UPDATE ON public.wa_templates FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER wa_queue_touch BEFORE UPDATE ON public.wa_queue FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER wa_config_touch BEFORE UPDATE ON public.wa_config FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
