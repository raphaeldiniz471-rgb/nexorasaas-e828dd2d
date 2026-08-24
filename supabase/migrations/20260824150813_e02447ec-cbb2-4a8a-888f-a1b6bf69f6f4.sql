-- =====================================================================
-- NEXORA — ECOSSISTEMA DO CRIADOR DE PROJETOS
-- =====================================================================

-- 1) COMANDOS DO USUÁRIO
CREATE TABLE IF NOT EXISTS public.project_commands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  organization_id uuid,
  content text NOT NULL,
  intent text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'PENDING',
  changed_project boolean NOT NULL DEFAULT false,
  credits_used integer NOT NULL DEFAULT 0,
  result_version_id uuid,
  result_version_number integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT project_commands_status_chk CHECK (status IN ('PENDING','RUNNING','COMPLETED','FAILED','CANCELLED','ROLLED_BACK'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_commands TO authenticated;
GRANT ALL ON public.project_commands TO service_role;
ALTER TABLE public.project_commands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own project commands" ON public.project_commands FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS project_commands_project_idx ON public.project_commands(project_id, created_at DESC);

-- 2) CONJUNTOS DE ALTERAÇÃO
CREATE TABLE IF NOT EXISTS public.project_change_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  command_id uuid REFERENCES public.project_commands(id) ON DELETE SET NULL,
  version_id uuid,
  version_number integer,
  build_id uuid,
  agent text,
  skill_id uuid,
  files jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_change_sets TO authenticated;
GRANT ALL ON public.project_change_sets TO service_role;
ALTER TABLE public.project_change_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own project change sets" ON public.project_change_sets FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS project_change_sets_project_idx ON public.project_change_sets(project_id, created_at DESC);

-- 3) CONFIGURAÇÕES DO PROJETO
CREATE TABLE IF NOT EXISTS public.project_settings (
  project_id uuid PRIMARY KEY REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  auto_publish boolean NOT NULL DEFAULT false,
  seo jsonb NOT NULL DEFAULT '{}'::jsonb,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_settings TO authenticated;
GRANT ALL ON public.project_settings TO service_role;
ALTER TABLE public.project_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own project settings" ON public.project_settings FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER project_settings_touch BEFORE UPDATE ON public.project_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 4) TRANSFERÊNCIAS
CREATE TABLE IF NOT EXISTS public.project_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  from_user_id uuid NOT NULL,
  to_user_id uuid,
  to_email text NOT NULL,
  from_organization_id uuid,
  to_organization_id uuid,
  status text NOT NULL DEFAULT 'PENDING',
  failure_reason text,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT project_transfers_status_chk CHECK (status IN ('PENDING','VALIDATED','COMPLETED','FAILED','CANCELLED'))
);
GRANT SELECT, INSERT, UPDATE ON public.project_transfers TO authenticated;
GRANT ALL ON public.project_transfers TO service_role;
ALTER TABLE public.project_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "transfers visible to both sides" ON public.project_transfers FOR SELECT TO authenticated
  USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);
CREATE INDEX IF NOT EXISTS project_transfers_project_idx ON public.project_transfers(project_id, created_at DESC);

-- 5) AUDITORIA DO PROJETO
CREATE TABLE IF NOT EXISTS public.project_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid,
  organization_id uuid,
  user_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  result text NOT NULL DEFAULT 'ok',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.project_audit_events TO authenticated;
GRANT ALL ON public.project_audit_events TO service_role;
ALTER TABLE public.project_audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own audit events read" ON public.project_audit_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own audit events insert" ON public.project_audit_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS project_audit_events_project_idx ON public.project_audit_events(project_id, created_at DESC);

-- 6) HABILIDADES
CREATE TABLE IF NOT EXISTS public.nexora_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  organization_id uuid,
  name text NOT NULL,
  description text,
  source text NOT NULL DEFAULT 'manual',
  source_url text,
  version text NOT NULL DEFAULT '0.0.0',
  permissions text[] NOT NULL DEFAULT '{}',
  tools jsonb NOT NULL DEFAULT '[]'::jsonb,
  dependencies jsonb NOT NULL DEFAULT '[]'::jsonb,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'PENDING',
  validation jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nexora_skills_status_chk CHECK (status IN ('PENDING','VALIDATING','VALIDATED','QUARANTINED','ACTIVE','DISABLED','FAILED')),
  CONSTRAINT nexora_skills_unique_name UNIQUE (user_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_skills TO authenticated;
GRANT ALL ON public.nexora_skills TO service_role;
ALTER TABLE public.nexora_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own skills" ON public.nexora_skills FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER nexora_skills_touch BEFORE UPDATE ON public.nexora_skills
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 7) DRAFT VS PUBLICADO
ALTER TABLE public.ai_builder_projects
  ADD COLUMN IF NOT EXISTS published_version_id uuid,
  ADD COLUMN IF NOT EXISTS published_version_number integer,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

-- 8) TRANSFERÊNCIA ATÔMICA DE PROPRIEDADE
CREATE OR REPLACE FUNCTION public.nexora_transfer_project(_project_id uuid, _to_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_project public.ai_builder_projects;
  v_to_user uuid;
  v_to_org uuid;
  v_transfer_id uuid;
  v_tbl record;
  v_moved jsonb := '{}'::jsonb;
  v_rows bigint;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_project FROM public.ai_builder_projects
   WHERE id = _project_id FOR UPDATE;
  IF v_project.id IS NULL THEN
    RAISE EXCEPTION 'PROJECT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
  IF v_project.user_id <> v_actor THEN
    RAISE EXCEPTION 'NOT_PROJECT_OWNER' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_to_user FROM auth.users
   WHERE lower(email) = lower(btrim(_to_email)) LIMIT 1;

  IF v_to_user IS NULL THEN
    INSERT INTO public.project_transfers(project_id, from_user_id, to_email, from_organization_id, status, failure_reason)
    VALUES (_project_id, v_actor, _to_email, v_project.organization_id, 'FAILED', 'ACCOUNT_NOT_FOUND')
    RETURNING id INTO v_transfer_id;
    INSERT INTO public.project_audit_events(project_id, organization_id, user_id, action, entity, entity_id, result, metadata)
    VALUES (_project_id, v_project.organization_id, v_actor, 'project.transfer', 'project', _project_id, 'failed',
            jsonb_build_object('reason','ACCOUNT_NOT_FOUND','to_email',_to_email));
    RETURN jsonb_build_object('ok', false, 'reason', 'ACCOUNT_NOT_FOUND', 'transfer_id', v_transfer_id);
  END IF;

  IF v_to_user = v_actor THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'ALREADY_OWNER');
  END IF;

  -- workspace válido do destinatário (organização pessoal)
  SELECT id INTO v_to_org FROM public.organizations
   WHERE owner_id = v_to_user AND project_id IS NULL
   ORDER BY created_at LIMIT 1;

  INSERT INTO public.project_transfers(project_id, from_user_id, to_user_id, to_email,
    from_organization_id, to_organization_id, status, snapshot)
  VALUES (_project_id, v_actor, v_to_user, _to_email, v_project.organization_id, v_to_org, 'VALIDATED',
          jsonb_build_object('project_name', v_project.name, 'current_version_id', v_project.current_version_id))
  RETURNING id INTO v_transfer_id;

  -- move todas as tabelas que possuem project_id + user_id (transação única)
  FOR v_tbl IN
    SELECT c1.table_name AS t
      FROM information_schema.columns c1
      JOIN information_schema.columns c2
        ON c2.table_schema = c1.table_schema AND c2.table_name = c1.table_name AND c2.column_name = 'user_id'
     WHERE c1.table_schema = 'public'
       AND c1.column_name = 'project_id'
       AND c1.table_name <> 'project_transfers'
  LOOP
    EXECUTE format('UPDATE public.%I SET user_id = $1 WHERE project_id = $2 AND user_id = $3', v_tbl.t)
      USING v_to_user, _project_id, v_actor;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      v_moved := v_moved || jsonb_build_object(v_tbl.t, v_rows);
    END IF;
  END LOOP;

  UPDATE public.ai_builder_projects
     SET user_id = v_to_user,
         organization_id = COALESCE(v_to_org, organization_id),
         updated_at = now()
   WHERE id = _project_id;

  -- validação do novo estado (nunca deixar projeto órfão)
  PERFORM 1 FROM public.ai_builder_projects WHERE id = _project_id AND user_id = v_to_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TRANSFER_VALIDATION_FAILED';
  END IF;

  UPDATE public.project_transfers
     SET status = 'COMPLETED', completed_at = now(),
         snapshot = snapshot || jsonb_build_object('moved', v_moved)
   WHERE id = v_transfer_id;

  INSERT INTO public.project_audit_events(project_id, organization_id, user_id, action, entity, entity_id, result, metadata)
  VALUES (_project_id, v_to_org, v_actor, 'project.transfer', 'project', _project_id, 'ok',
          jsonb_build_object('to_user_id', v_to_user, 'to_email', _to_email, 'moved', v_moved)),
         (_project_id, v_to_org, v_to_user, 'project.received', 'project', _project_id, 'ok',
          jsonb_build_object('from_user_id', v_actor, 'moved', v_moved));

  RETURN jsonb_build_object('ok', true, 'transfer_id', v_transfer_id,
    'to_user_id', v_to_user, 'to_organization_id', v_to_org, 'moved', v_moved);
END;
$$;

-- destinatário de transferência (pré-validação, sem expor dados sensíveis)
CREATE OR REPLACE FUNCTION public.nexora_lookup_transfer_target(_email text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_user uuid; v_name text; v_org uuid; v_org_name text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
  END IF;
  SELECT u.id, COALESCE(p.full_name, split_part(u.email,'@',1))
    INTO v_user, v_name
    FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
   WHERE lower(u.email) = lower(btrim(_email)) LIMIT 1;
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;
  SELECT id, name INTO v_org, v_org_name FROM public.organizations
   WHERE owner_id = v_user AND project_id IS NULL ORDER BY created_at LIMIT 1;
  RETURN jsonb_build_object('found', true, 'user_id', v_user, 'name', v_name,
    'email', lower(btrim(_email)), 'organization_id', v_org, 'organization_name', v_org_name);
END;
$$;
