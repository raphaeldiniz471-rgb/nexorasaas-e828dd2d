create or replace function public.nx_whoami()
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('uid', auth.uid(), 'role', current_setting('role', true), 'jwt_sub', current_setting('request.jwt.claim.sub', true))
$$;
grant execute on function public.nx_whoami() to authenticated;