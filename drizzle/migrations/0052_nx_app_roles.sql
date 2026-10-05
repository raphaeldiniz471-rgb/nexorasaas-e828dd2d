CREATE TABLE public.nx_app_roles (
  app_id text NOT NULL,
  user_id uuid NOT NULL,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, user_id)
);
GRANT SELECT ON public.nx_app_roles TO authenticated;
GRANT ALL ON public.nx_app_roles TO service_role;
ALTER TABLE public.nx_app_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own app role read" ON public.nx_app_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.nx_app_is_staff(_app text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.nx_app_roles WHERE app_id = _app AND user_id = auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.nx_app_user_id_by_email(_email text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(_email) LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.nx_app_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nx_app_user_id_by_email(text) TO service_role;

CREATE POLICY "staff read app state" ON public.nx_app_state FOR SELECT TO authenticated USING (public.nx_app_is_staff(app_id));
CREATE POLICY "staff update listings" ON public.nx_app_listings FOR UPDATE TO authenticated USING (public.nx_app_is_staff(app_id)) WITH CHECK (public.nx_app_is_staff(app_id));
CREATE POLICY "staff delete listings" ON public.nx_app_listings FOR DELETE TO authenticated USING (public.nx_app_is_staff(app_id));