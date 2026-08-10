
CREATE OR REPLACE FUNCTION public.increment_project_spec_version(p_project_id UUID, p_tenant_id UUID)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_next_version INT;
BEGIN
    INSERT INTO public.project_runtime_states (project_id, tenant_id, spec_version, runtime_status, updated_at)
    VALUES (p_project_id, p_tenant_id, 1, 'stale', now())
    ON CONFLICT (project_id) 
    DO UPDATE SET 
        spec_version = project_runtime_states.spec_version + 1,
        runtime_status = 'stale',
        updated_at = now()
    RETURNING spec_version INTO v_next_version;
    
    RETURN v_next_version;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_project_spec_version TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_project_spec_version TO service_role;
