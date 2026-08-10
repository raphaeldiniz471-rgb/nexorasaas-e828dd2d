
-- Crie a tabela para estados de runtime se ela não existir
CREATE TABLE IF NOT EXISTS public.project_runtime_states (
    project_id uuid PRIMARY KEY REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
    tenant_id uuid NOT NULL,
    spec_version integer DEFAULT 0,
    spec_hash text,
    runtime_spec_version integer DEFAULT 0,
    runtime_spec_hash text,
    runtime_status text DEFAULT 'stale',
    last_synchronized_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Habilite RLS e conceda permissões
ALTER TABLE public.project_runtime_states ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_runtime_states TO authenticated;
GRANT ALL ON public.project_runtime_states TO service_role;

-- RPC para incremento atômico de versão
CREATE OR REPLACE FUNCTION public.increment_project_spec_version(
    p_project_id uuid,
    p_tenant_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_next_version integer;
BEGIN
    INSERT INTO public.project_runtime_states (
        project_id, 
        tenant_id, 
        spec_version, 
        runtime_status, 
        updated_at
    )
    VALUES (
        p_project_id, 
        p_tenant_id, 
        1, 
        'stale', 
        now()
    )
    ON CONFLICT (project_id) 
    DO UPDATE SET 
        spec_version = project_runtime_states.spec_version + 1,
        runtime_status = 'stale',
        updated_at = now()
    RETURNING spec_version INTO v_next_version;
    
    RETURN v_next_version;
END;
$$;
