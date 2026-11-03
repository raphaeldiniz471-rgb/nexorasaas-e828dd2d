CREATE TABLE public.app_end_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text NOT NULL,
  password_hash text,
  google_sub text,
  ip_hash text,
  failed_logins integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz,
  UNIQUE (project_id, email)
);
CREATE INDEX app_end_users_ip_idx ON public.app_end_users (project_id, ip_hash);
GRANT ALL ON public.app_end_users TO service_role;
ALTER TABLE public.app_end_users ENABLE ROW LEVEL SECURITY;