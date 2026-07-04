ALTER TABLE public.wa_message_log
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS error text;

CREATE UNIQUE INDEX IF NOT EXISTS wa_message_log_queue_template_uniq
  ON public.wa_message_log (queue_id, template_id)
  WHERE queue_id IS NOT NULL AND template_id IS NOT NULL;