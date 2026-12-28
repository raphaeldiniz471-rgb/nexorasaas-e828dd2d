
-- NEXORA — RUNTIME CONSISTENCY & VERSIONING (B7.3)
CREATE TABLE IF NOT EXISTS public.project_runtime_states (
    project_id UUID PRIMARY KEY REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL,
    spec_version INT NOT NULL DEFAULT 0,
    spec_hash TEXT NOT NULL DEFAULT '',
    runtime_spec_version INT NOT NULL DEFAULT 0,
    runtime_spec_hash TEXT NOT NULL DEFAULT '',
    runtime_status TEXT NOT NULL DEFAULT 'stale',
    last_synchronized_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_runtime_states TO authenticated;
GRANT ALL ON public.project_runtime_states TO service_role;

ALTER TABLE public.project_runtime_states ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can manage runtime state for their own projects' AND tablename = 'project_runtime_states') THEN
        CREATE POLICY "Users can manage runtime state for their own projects"
        ON public.project_runtime_states
        FOR ALL
        TO authenticated
        USING (
            EXISTS (
                SELECT 1 FROM public.ai_builder_projects
                WHERE ai_builder_projects.id = project_runtime_states.project_id
                AND ai_builder_projects.user_id = auth.uid()
            )
        );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_runtime_states_consistency 
ON public.project_runtime_states(project_id, spec_version, runtime_spec_version);
