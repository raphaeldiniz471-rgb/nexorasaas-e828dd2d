CREATE TABLE IF NOT EXISTS public.nexora_visual_intent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid,
  version_id uuid,
  niche text,
  fingerprint_hash text NOT NULL,
  tokens jsonb NOT NULL DEFAULT '[]'::jsonb,
  opening text,
  composition text,
  specificity numeric,
  recomposed boolean NOT NULL DEFAULT false,
  fidelity_score numeric,
  reasoning jsonb,
  traceability jsonb,
  plan jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.nexora_visual_intent TO authenticated;
GRANT ALL ON public.nexora_visual_intent TO service_role;

ALTER TABLE public.nexora_visual_intent ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "visual_intent_owner_read" ON public.nexora_visual_intent;
CREATE POLICY "visual_intent_owner_read" ON public.nexora_visual_intent
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS nexora_visual_intent_user_created_idx
  ON public.nexora_visual_intent (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS nexora_visual_intent_project_idx
  ON public.nexora_visual_intent (project_id);