ALTER TABLE public.ai_builder_projects
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ai_builder_projects_organization_idx
  ON public.ai_builder_projects(organization_id);

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS is_primary boolean NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS organizations_primary_per_project_uidx
  ON public.organizations(project_id) WHERE is_primary;

CREATE UNIQUE INDEX IF NOT EXISTS organization_members_unique_member_uidx
  ON public.organization_members(organization_id, user_id);