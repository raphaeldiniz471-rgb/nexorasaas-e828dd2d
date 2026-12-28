CREATE TABLE public.nx_app_user_state (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
 end_user_id uuid NOT NULL REFERENCES public.app_end_users(id) ON DELETE CASCADE,
 key text NOT NULL,
 value jsonb NOT NULL DEFAULT '{}'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(project_id,end_user_id,key)
);
GRANT ALL ON public.nx_app_user_state TO service_role;
ALTER TABLE public.nx_app_user_state ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.nx_app_user_activity (
 id uuid PRIMARY KEY,
 project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
 end_user_id uuid NOT NULL REFERENCES public.app_end_users(id) ON DELETE CASCADE,
 kind text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nx_app_user_activity TO authenticated;
GRANT ALL ON public.nx_app_user_activity TO service_role;
ALTER TABLE public.nx_app_user_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_reads_activity ON public.nx_app_user_activity FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id=project_id AND p.user_id=auth.uid()));
CREATE INDEX nx_app_user_activity_project_time ON public.nx_app_user_activity(project_id,created_at DESC);
CREATE FUNCTION public.nx_app_user_state_write(p_project uuid,p_user uuid,p_key text,p_value jsonb,p_mutation uuid) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.app_end_users WHERE id=p_user AND project_id=p_project) THEN RAISE EXCEPTION 'Invalid account'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_project::text || p_user::text,0));
 IF EXISTS(SELECT 1 FROM public.nx_app_user_activity WHERE id=p_mutation) THEN RETURN; END IF;
 INSERT INTO public.nx_app_user_activity(id,project_id,end_user_id,kind) VALUES(p_mutation,p_project,p_user,CASE WHEN p_key LIKE 'nx-ex-%' THEN 'treino' WHEN p_key='nx-wk' THEN 'presenca' WHEN p_key='mod' THEN 'progresso' WHEN p_key='nx-perfil' THEN 'perfil' ELSE 'registro' END);
 INSERT INTO public.nx_app_user_state(project_id,end_user_id,key,value) VALUES(p_project,p_user,p_key,p_value) ON CONFLICT(project_id,end_user_id,key) DO UPDATE SET value=excluded.value,updated_at=now();
END $$;
REVOKE ALL ON FUNCTION public.nx_app_user_state_write(uuid,uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nx_app_user_state_write(uuid,uuid,text,jsonb,uuid) TO service_role;