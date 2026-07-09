
ALTER TABLE public.nexora_brain_rules
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'global',
  ADD COLUMN IF NOT EXISTS enforcement text NOT NULL DEFAULT 'block',
  ADD COLUMN IF NOT EXISTS keywords text[] NOT NULL DEFAULT '{}'::text[];

CREATE TABLE IF NOT EXISTS public.nexora_rule_violations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid REFERENCES public.nexora_brain_rules(id) ON DELETE SET NULL,
  category text NOT NULL,
  scope text NOT NULL,
  actor_id uuid,
  matched_keyword text,
  excerpt text,
  action text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_rule_violations TO authenticated;
GRANT ALL ON public.nexora_rule_violations TO service_role;
ALTER TABLE public.nexora_rule_violations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads rule violations" ON public.nexora_rule_violations
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'::app_role));
