
-- Column-level revoke: only service_role can SELECT raw sensitive columns
REVOKE SELECT (fields) ON public.user_api_keys FROM anon, authenticated;
REVOKE SELECT (access_token, webhook_secret) ON public.payment_gateways FROM anon, authenticated;

-- Safe masked preview RPC for the owner
CREATE OR REPLACE FUNCTION public.user_api_keys_get_masked(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_fields jsonb;
  v_masked jsonb := '{}'::jsonb;
  k text;
  v text;
  masked text;
  len int;
BEGIN
  SELECT user_id, fields INTO v_owner, v_fields FROM public.user_api_keys WHERE id = _id;
  IF v_owner IS NULL THEN
    RETURN NULL;
  END IF;
  IF v_owner <> auth.uid() THEN
    -- Log unauthorized access attempt
    INSERT INTO public.security_events(actor_id, target_user_id, event, severity, metadata)
    VALUES (auth.uid(), v_owner, 'api_key.unauthorized_read_attempt', 'critical', jsonb_build_object('key_id', _id));
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  FOR k, v IN SELECT key, value FROM jsonb_each_text(COALESCE(v_fields, '{}'::jsonb)) LOOP
    len := length(COALESCE(v, ''));
    IF len <= 4 THEN
      masked := repeat('*', GREATEST(len, 4));
    ELSE
      masked := left(v, 3) || repeat('*', GREATEST(len - 7, 8)) || right(v, 4);
    END IF;
    v_masked := v_masked || jsonb_build_object(k, masked);
  END LOOP;
  RETURN v_masked;
END; $$;
REVOKE EXECUTE ON FUNCTION public.user_api_keys_get_masked(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_api_keys_get_masked(uuid) TO authenticated;
