CREATE OR REPLACE FUNCTION public.nexora_transfer_project(_project_id uuid, _to_email text, _actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actor uuid := _actor;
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

  SELECT id INTO v_to_org FROM public.organizations
   WHERE owner_id = v_to_user AND project_id IS NULL
   ORDER BY created_at LIMIT 1;

  INSERT INTO public.project_transfers(project_id, from_user_id, to_user_id, to_email,
    from_organization_id, to_organization_id, status, snapshot)
  VALUES (_project_id, v_actor, v_to_user, _to_email, v_project.organization_id, v_to_org, 'VALIDATED',
          jsonb_build_object('project_name', v_project.name, 'current_version_id', v_project.current_version_id))
  RETURNING id INTO v_transfer_id;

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
$function$;

REVOKE ALL ON FUNCTION public.nexora_transfer_project(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_transfer_project(uuid, text, uuid) TO service_role;
DROP FUNCTION public.nexora_transfer_project(uuid, text);

DROP POLICY "listings public read" ON public.nx_app_listings;
CREATE POLICY "listings visible read" ON public.nx_app_listings FOR SELECT TO anon, authenticated
  USING (hidden IS NOT TRUE OR COALESCE(base_key, '') <> '');
CREATE POLICY "listings owner staff read" ON public.nx_app_listings FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nx_app_is_staff(app_id));