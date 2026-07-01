CREATE TABLE public.system_learning_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  pattern TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other',
  success_count INTEGER NOT NULL DEFAULT 0,
  fail_count INTEGER NOT NULL DEFAULT 0,
  weight NUMERIC NOT NULL DEFAULT 0,
  example JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (category, pattern)
);
GRANT SELECT ON public.system_learning_patterns TO authenticated;
GRANT ALL ON public.system_learning_patterns TO service_role;
ALTER TABLE public.system_learning_patterns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning read all authenticated"
  ON public.system_learning_patterns FOR SELECT TO authenticated USING (true);
CREATE POLICY "learning svc all"
  ON public.system_learning_patterns FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE INDEX idx_learning_cat_weight ON public.system_learning_patterns (category, weight DESC);

CREATE OR REPLACE FUNCTION public.record_learning_pattern(
  _category TEXT, _pattern TEXT, _kind TEXT, _success BOOLEAN, _example JSONB
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.system_learning_patterns(category, pattern, kind, success_count, fail_count, weight, example)
  VALUES (_category, _pattern, COALESCE(_kind,'other'),
          CASE WHEN _success THEN 1 ELSE 0 END,
          CASE WHEN _success THEN 0 ELSE 1 END,
          CASE WHEN _success THEN 1 ELSE -1.5 END,
          COALESCE(_example, '{}'::jsonb))
  ON CONFLICT (category, pattern) DO UPDATE SET
    success_count = system_learning_patterns.success_count + CASE WHEN _success THEN 1 ELSE 0 END,
    fail_count    = system_learning_patterns.fail_count    + CASE WHEN _success THEN 0 ELSE 1 END,
    weight        = (system_learning_patterns.success_count + CASE WHEN _success THEN 1 ELSE 0 END)
                    - 1.5 * (system_learning_patterns.fail_count + CASE WHEN _success THEN 0 ELSE 1 END),
    example       = COALESCE(_example, system_learning_patterns.example),
    updated_at    = now();
END; $$;
GRANT EXECUTE ON FUNCTION public.record_learning_pattern(TEXT,TEXT,TEXT,BOOLEAN,JSONB) TO authenticated, service_role;