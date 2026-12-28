ALTER TABLE public.organizations ALTER COLUMN project_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS organizations_account_per_owner_uidx
  ON public.organizations (owner_id)
  WHERE project_id IS NULL;

CREATE OR REPLACE FUNCTION public.ensure_account_identity()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_org_id uuid;
  v_member_id uuid;
  v_saas_user_id uuid;
  v_slug text;
  v_created boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT u.email, COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email,'@',1))
    INTO v_email, v_name
    FROM auth.users u WHERE u.id = v_uid;

  INSERT INTO public.profiles (id, full_name)
  VALUES (v_uid, v_name)
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_org_id
    FROM public.organizations
   WHERE owner_id = v_uid AND project_id IS NULL
   LIMIT 1;

  IF v_org_id IS NULL THEN
    v_slug := 'acct-' || replace(v_uid::text, '-', '');
    INSERT INTO public.organizations (project_id, owner_id, name, slug, is_primary, settings)
    VALUES (NULL, v_uid, COALESCE(NULLIF(v_name,''), 'Minha organização'), v_slug, false,
            jsonb_build_object('kind','account'))
    RETURNING id INTO v_org_id;
    v_created := true;
  END IF;

  SELECT id INTO v_saas_user_id
    FROM public.saas_users
   WHERE organization_id = v_org_id AND auth_reference = v_uid::text
   LIMIT 1;

  IF v_saas_user_id IS NULL THEN
    INSERT INTO public.saas_users (organization_id, email, name, auth_reference, status, metadata)
    VALUES (v_org_id, COALESCE(v_email, v_uid::text || '@local'), v_name, v_uid::text, 'active',
            jsonb_build_object('origin','account_bootstrap'))
    RETURNING id INTO v_saas_user_id;
  END IF;

  SELECT id INTO v_member_id
    FROM public.organization_members
   WHERE organization_id = v_org_id AND user_id = v_uid
   LIMIT 1;

  IF v_member_id IS NULL THEN
    INSERT INTO public.organization_members (organization_id, user_id, role, saas_user_id)
    VALUES (v_org_id, v_uid, 'owner', v_saas_user_id)
    RETURNING id INTO v_member_id;
  ELSE
    UPDATE public.organization_members
       SET role = 'owner', saas_user_id = COALESCE(saas_user_id, v_saas_user_id)
     WHERE id = v_member_id;
  END IF;

  RETURN jsonb_build_object(
    'user_id', v_uid,
    'organization_id', v_org_id,
    'membership_id', v_member_id,
    'saas_user_id', v_saas_user_id,
    'created', v_created
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_account_identity() FROM public;
GRANT EXECUTE ON FUNCTION public.ensure_account_identity() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_account_identity() TO service_role;