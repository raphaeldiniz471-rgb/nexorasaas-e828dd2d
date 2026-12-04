CREATE TYPE public.app_end_role AS ENUM ('owner', 'admin');

ALTER TABLE public.app_end_users ADD CONSTRAINT app_end_users_id_project_key UNIQUE (id, project_id);

CREATE TABLE public.app_end_user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  end_user_id uuid NOT NULL,
  role public.app_end_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (end_user_id, role),
  FOREIGN KEY (end_user_id, project_id) REFERENCES public.app_end_users (id, project_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX app_end_user_roles_one_owner ON public.app_end_user_roles (project_id) WHERE role = 'owner';
CREATE INDEX app_end_user_roles_project_idx ON public.app_end_user_roles (project_id);

REVOKE ALL ON public.app_end_user_roles FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.app_end_user_roles TO service_role;
ALTER TABLE public.app_end_user_roles ENABLE ROW LEVEL SECURITY;