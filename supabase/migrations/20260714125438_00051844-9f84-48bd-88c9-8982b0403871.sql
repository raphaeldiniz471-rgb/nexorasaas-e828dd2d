
ALTER TABLE public.nexora_creative_jobs
  ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'QUEUED',
  ADD COLUMN IF NOT EXISTS progress int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS spec jsonb,
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS claimed_by text,
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

ALTER TABLE public.nexora_creative_jobs
  DROP CONSTRAINT IF EXISTS nexora_creative_jobs_state_check;
ALTER TABLE public.nexora_creative_jobs
  ADD CONSTRAINT nexora_creative_jobs_state_check
  CHECK (state IN ('QUEUED','GENERATING_SCENES','GENERATING_AUDIO','RENDERING','UPLOADING','FINISHED','FAILED'));

CREATE INDEX IF NOT EXISTS idx_creative_jobs_state_created
  ON public.nexora_creative_jobs (state, created_at);
CREATE INDEX IF NOT EXISTS idx_creative_jobs_user
  ON public.nexora_creative_jobs (user_id, created_at DESC);
