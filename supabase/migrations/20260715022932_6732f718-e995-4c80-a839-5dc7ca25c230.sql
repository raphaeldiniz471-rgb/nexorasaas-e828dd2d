
CREATE TABLE public.nexora_brain_patterns (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name text NOT NULL,
  signature text NOT NULL,
  keywords text[] NOT NULL DEFAULT ARRAY[]::text[],
  output text NOT NULL,
  quality numeric NOT NULL DEFAULT 0.5,
  reuse_count integer NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  failure_count integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain_name, signature)
);
GRANT SELECT ON public.nexora_brain_patterns TO authenticated;
GRANT ALL ON public.nexora_brain_patterns TO service_role;
ALTER TABLE public.nexora_brain_patterns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "patterns read authenticated" ON public.nexora_brain_patterns
  FOR SELECT TO authenticated USING (true);
CREATE INDEX idx_brain_patterns_brain ON public.nexora_brain_patterns(brain_name, active, quality DESC);
CREATE INDEX idx_brain_patterns_kw ON public.nexora_brain_patterns USING gin(keywords);
CREATE TRIGGER trg_brain_patterns_updated BEFORE UPDATE ON public.nexora_brain_patterns
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.nexora_brain_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name text NOT NULL,
  name text NOT NULL,
  keywords text[] NOT NULL DEFAULT ARRAY[]::text[],
  body text NOT NULL,
  quality numeric NOT NULL DEFAULT 0.5,
  reuse_count integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain_name, name)
);
GRANT SELECT ON public.nexora_brain_templates TO authenticated;
GRANT ALL ON public.nexora_brain_templates TO service_role;
ALTER TABLE public.nexora_brain_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "templates read authenticated" ON public.nexora_brain_templates
  FOR SELECT TO authenticated USING (true);
CREATE INDEX idx_brain_templates_brain ON public.nexora_brain_templates(brain_name, active, quality DESC);
CREATE INDEX idx_brain_templates_kw ON public.nexora_brain_templates USING gin(keywords);
CREATE TRIGGER trg_brain_templates_updated BEFORE UPDATE ON public.nexora_brain_templates
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.nexora_brain_inferences
  ADD COLUMN IF NOT EXISTS native_score numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS native_sources jsonb NOT NULL DEFAULT '{}'::jsonb;
