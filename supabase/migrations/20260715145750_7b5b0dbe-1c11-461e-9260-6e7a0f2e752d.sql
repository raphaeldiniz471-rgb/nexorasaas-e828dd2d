
CREATE TABLE public.nexora_brain_architecture_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_type text NOT NULL,
  target text NOT NULL,
  rationale text,
  gap_signal jsonb NOT NULL DEFAULT '{}'::jsonb,
  estimated_impact numeric NOT NULL DEFAULT 0,
  council_score numeric NOT NULL DEFAULT 0,
  votes jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'proposed',
  test_outcome jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proposal_type, target)
);
GRANT ALL ON public.nexora_brain_architecture_proposals TO service_role;
ALTER TABLE public.nexora_brain_architecture_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "arch_proposals_service_only" ON public.nexora_brain_architecture_proposals
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
CREATE TRIGGER trg_arch_proposals_updated_at
  BEFORE UPDATE ON public.nexora_brain_architecture_proposals
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
