
CREATE TABLE public.nexora_creative_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  input jsonb NOT NULL,
  result jsonb,
  error text,
  cost integer NOT NULL DEFAULT 0,
  unlimited boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.nexora_creative_jobs TO authenticated;
GRANT ALL ON public.nexora_creative_jobs TO service_role;

ALTER TABLE public.nexora_creative_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own jobs select" ON public.nexora_creative_jobs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own jobs insert" ON public.nexora_creative_jobs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE INDEX nexora_creative_jobs_status_idx
  ON public.nexora_creative_jobs (status, created_at)
  WHERE status IN ('pending','processing');

CREATE INDEX nexora_creative_jobs_user_idx
  ON public.nexora_creative_jobs (user_id, created_at DESC);

CREATE TRIGGER nexora_creative_jobs_touch
  BEFORE UPDATE ON public.nexora_creative_jobs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Reserva atômica de próximos jobs (evita corrida entre workers)
CREATE OR REPLACE FUNCTION public.nexora_creative_claim_jobs(_limit integer)
RETURNS SETOF public.nexora_creative_jobs
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH picked AS (
    SELECT id FROM public.nexora_creative_jobs
     WHERE status = 'pending'
     ORDER BY created_at ASC
     FOR UPDATE SKIP LOCKED
     LIMIT GREATEST(1, LEAST(_limit, 20))
  )
  UPDATE public.nexora_creative_jobs j
     SET status = 'processing',
         started_at = now(),
         attempts = attempts + 1,
         updated_at = now()
    FROM picked
   WHERE j.id = picked.id
   RETURNING j.*;
$$;
