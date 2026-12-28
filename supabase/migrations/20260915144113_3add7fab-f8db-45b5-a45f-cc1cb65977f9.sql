CREATE TABLE public.email_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid,
  event_type text NOT NULL,
  email text NOT NULL,
  template_key text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  provider text NOT NULL DEFAULT 'resend',
  provider_message_id text,
  reference_id text NOT NULL DEFAULT '',
  scheduled_date date,
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  failed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_events_status_check CHECK (status IN ('pending','processing','sent','failed','cancelled'))
);

GRANT SELECT ON public.email_events TO authenticated;
GRANT ALL ON public.email_events TO service_role;

ALTER TABLE public.email_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own email events"
ON public.email_events FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE UNIQUE INDEX email_events_identity_idx
ON public.email_events (user_id, event_type, reference_id, COALESCE(scheduled_date, DATE '1970-01-01'));

CREATE INDEX email_events_pending_idx
ON public.email_events (status, scheduled_for);

CREATE TRIGGER email_events_touch_updated_at
BEFORE UPDATE ON public.email_events
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();