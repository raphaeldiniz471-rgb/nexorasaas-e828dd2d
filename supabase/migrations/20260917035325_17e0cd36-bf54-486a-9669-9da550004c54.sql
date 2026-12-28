CREATE TABLE public.email_inbound_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL DEFAULT 'email.received',
  message_id TEXT,
  from_email TEXT NOT NULL DEFAULT '',
  from_name TEXT,
  to_emails TEXT[] NOT NULL DEFAULT '{}',
  subject TEXT NOT NULL DEFAULT '',
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error TEXT,
  thread_id UUID,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.email_inbound_events TO authenticated;
GRANT ALL ON public.email_inbound_events TO service_role;

ALTER TABLE public.email_inbound_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner reads inbound events"
ON public.email_inbound_events FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'owner'));

CREATE INDEX idx_email_inbound_events_status ON public.email_inbound_events (status, received_at DESC);
CREATE INDEX idx_email_inbound_events_received ON public.email_inbound_events (received_at DESC);

CREATE TRIGGER touch_email_inbound_events
BEFORE UPDATE ON public.email_inbound_events
FOR EACH ROW EXECUTE FUNCTION public.mail_touch_updated_at();