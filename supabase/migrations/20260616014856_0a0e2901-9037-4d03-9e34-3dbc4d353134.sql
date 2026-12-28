CREATE TABLE public.ai_builder_memory (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_builder_memory TO authenticated;
GRANT ALL ON public.ai_builder_memory TO service_role;
ALTER TABLE public.ai_builder_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own memory" ON public.ai_builder_memory FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);