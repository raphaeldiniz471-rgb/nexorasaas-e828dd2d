
-- ============= FASE 1: AUTH + PERMISSION ENGINE =============
-- Roles e matriz de permissões por SystemSpec gerado.

CREATE TABLE public.system_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spec_id uuid NOT NULL REFERENCES public.system_specs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  name text NOT NULL,
  label text,
  is_default boolean NOT NULL DEFAULT false,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (spec_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_roles TO authenticated;
GRANT ALL ON public.system_roles TO service_role;
ALTER TABLE public.system_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner_manage_roles" ON public.system_roles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.system_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spec_id uuid NOT NULL REFERENCES public.system_specs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role_name text NOT NULL,
  entity_name text NOT NULL,
  can_view boolean NOT NULL DEFAULT true,
  can_create boolean NOT NULL DEFAULT false,
  can_update boolean NOT NULL DEFAULT false,
  can_delete boolean NOT NULL DEFAULT false,
  can_transition boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (spec_id, role_name, entity_name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_permissions TO authenticated;
GRANT ALL ON public.system_permissions TO service_role;
ALTER TABLE public.system_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner_manage_permissions" ON public.system_permissions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_system_permissions_touch
  BEFORE UPDATE ON public.system_permissions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- realtime
ALTER TABLE public.system_roles REPLICA IDENTITY FULL;
ALTER TABLE public.system_permissions REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_roles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_permissions;
