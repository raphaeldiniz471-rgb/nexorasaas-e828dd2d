
CREATE TABLE IF NOT EXISTS public.nexora_brain_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  priority integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_brain_rules TO authenticated;
GRANT ALL ON public.nexora_brain_rules TO service_role;
ALTER TABLE public.nexora_brain_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads brain rules" ON public.nexora_brain_rules FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner writes brain rules" ON public.nexora_brain_rules FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE TRIGGER trg_brain_rules_updated BEFORE UPDATE ON public.nexora_brain_rules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.nexora_brain_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event text NOT NULL,
  title text NOT NULL,
  description text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.nexora_brain_history TO authenticated;
GRANT ALL ON public.nexora_brain_history TO service_role;
ALTER TABLE public.nexora_brain_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads brain history" ON public.nexora_brain_history FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner writes brain history" ON public.nexora_brain_history FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'owner'));

CREATE TABLE IF NOT EXISTS public.nexora_brain_ai_toggles (
  provider text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  notes text,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_brain_ai_toggles TO authenticated;
GRANT ALL ON public.nexora_brain_ai_toggles TO service_role;
ALTER TABLE public.nexora_brain_ai_toggles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads toggles" ON public.nexora_brain_ai_toggles FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'owner'));
CREATE POLICY "owner writes toggles" ON public.nexora_brain_ai_toggles FOR ALL TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));

INSERT INTO public.nexora_brain_ai_toggles(provider, enabled) VALUES
  ('openai', true), ('gemini', true), ('anthropic', true), ('lovable', true)
ON CONFLICT (provider) DO NOTHING;
