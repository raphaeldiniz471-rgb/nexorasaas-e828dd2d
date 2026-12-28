CREATE TABLE public.editor_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  spec_before jsonb NOT NULL,
  spec_after jsonb NOT NULL,
  summary text,
  scope text NOT NULL DEFAULT 'visual',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_editor_snapshots_project ON public.editor_snapshots(project_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.editor_snapshots TO authenticated;
GRANT ALL ON public.editor_snapshots TO service_role;
ALTER TABLE public.editor_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own snapshots" ON public.editor_snapshots FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.editor_pending_edits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  prompt text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_editor_pending_project ON public.editor_pending_edits(project_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.editor_pending_edits TO authenticated;
GRANT ALL ON public.editor_pending_edits TO service_role;
ALTER TABLE public.editor_pending_edits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own pending edits" ON public.editor_pending_edits FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER editor_pending_touch BEFORE UPDATE ON public.editor_pending_edits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();