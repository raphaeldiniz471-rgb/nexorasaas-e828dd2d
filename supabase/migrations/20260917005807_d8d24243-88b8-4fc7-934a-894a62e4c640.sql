CREATE OR REPLACE FUNCTION public.mail_touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;

CREATE TABLE public.mail_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'comunicado',
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX mail_events_name_key ON public.mail_events (lower(name));

CREATE TABLE public.mail_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL DEFAULT '(sem assunto)',
  participants text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'open',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mail_threads_status_chk CHECK (status IN ('open','archived','closed'))
);
CREATE INDEX mail_threads_last_message_idx ON public.mail_threads (last_message_at DESC);

CREATE TABLE public.mail_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid REFERENCES public.mail_threads ON DELETE CASCADE,
  direction text NOT NULL,
  sender_email text NOT NULL,
  sender_name text,
  recipient_email text NOT NULL,
  subject text NOT NULL DEFAULT '(sem assunto)',
  content_text text,
  content_html text,
  message_id text,
  in_reply_to text,
  refs text,
  provider_message_id text,
  status text NOT NULL DEFAULT 'received',
  is_read boolean NOT NULL DEFAULT false,
  is_starred boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  labels text[] NOT NULL DEFAULT '{}',
  received_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mail_messages_direction_chk CHECK (direction IN ('inbound','outbound')),
  CONSTRAINT mail_messages_status_chk CHECK (status IN ('received','queued','sent','failed'))
);
CREATE UNIQUE INDEX mail_messages_message_id_key ON public.mail_messages (message_id) WHERE message_id IS NOT NULL;
CREATE INDEX mail_messages_thread_idx ON public.mail_messages (thread_id, created_at);
CREATE INDEX mail_messages_inbox_idx ON public.mail_messages (direction, is_archived, created_at DESC);

CREATE TABLE public.mail_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES public.mail_events ON DELETE SET NULL,
  subject text NOT NULL,
  content text NOT NULL DEFAULT '',
  audience_type text NOT NULL DEFAULT 'all',
  audience_user_id uuid,
  created_by uuid REFERENCES auth.users ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft',
  recipient_count integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  delivered_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  scheduled_at timestamptz,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CONSTRAINT mail_campaigns_status_chk CHECK (status IN ('draft','scheduled','queued','sending','completed','completed_with_failures','failed','cancelled')),
  CONSTRAINT mail_campaigns_audience_chk CHECK (audience_type IN ('all','user','admins'))
);
CREATE INDEX mail_campaigns_status_idx ON public.mail_campaigns (status, scheduled_at);

CREATE TABLE public.mail_campaign_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.mail_campaigns ON DELETE CASCADE,
  user_id uuid,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  provider_message_id text,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mail_campaign_recipients_status_chk CHECK (status IN ('pending','sent','failed','cancelled'))
);
CREATE UNIQUE INDEX mail_campaign_recipients_unique ON public.mail_campaign_recipients (campaign_id, lower(email));
CREATE INDEX mail_campaign_recipients_pending_idx ON public.mail_campaign_recipients (campaign_id, status);

CREATE TABLE public.mail_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid REFERENCES public.mail_threads ON DELETE SET NULL,
  recipient text,
  subject text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  event_id uuid REFERENCES public.mail_events ON DELETE SET NULL,
  audience_type text,
  audience_user_id uuid,
  created_by uuid REFERENCES auth.users ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mail_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  subject text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mail_events, public.mail_threads, public.mail_messages, public.mail_campaigns, public.mail_campaign_recipients, public.mail_drafts, public.mail_templates TO authenticated;
GRANT ALL ON public.mail_events, public.mail_threads, public.mail_messages, public.mail_campaigns, public.mail_campaign_recipients, public.mail_drafts, public.mail_templates TO service_role;

ALTER TABLE public.mail_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_campaign_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner_all_mail_events" ON public.mail_events FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner_all_mail_threads" ON public.mail_threads FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner_all_mail_messages" ON public.mail_messages FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner_all_mail_campaigns" ON public.mail_campaigns FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner_all_mail_campaign_recipients" ON public.mail_campaign_recipients FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner_all_mail_drafts" ON public.mail_drafts FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner_all_mail_templates" ON public.mail_templates FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));

CREATE TRIGGER mail_events_touch BEFORE UPDATE ON public.mail_events FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER mail_threads_touch BEFORE UPDATE ON public.mail_threads FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER mail_campaigns_touch BEFORE UPDATE ON public.mail_campaigns FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER mail_drafts_touch BEFORE UPDATE ON public.mail_drafts FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();
CREATE TRIGGER mail_templates_touch BEFORE UPDATE ON public.mail_templates FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();

INSERT INTO public.mail_events (name, category, description) VALUES
  ('Pagamento','financeiro','Comunicados relacionados a pagamentos.'),
  ('Nova assinatura','financeiro','Comunicados sobre novas assinaturas.'),
  ('Cancelamento','financeiro','Comunicados sobre cancelamentos.'),
  ('Novidade','produto','Novidades e lançamentos da plataforma.'),
  ('Atualização','produto','Atualizações do produto.'),
  ('Manutenção','operacional','Avisos de manutenção programada.'),
  ('Aviso importante','operacional','Avisos importantes para os usuários.'),
  ('Comunicado','comunicado','Comunicados gerais da Nexora.'),
  ('Outro','comunicado','Outros comunicados.');
