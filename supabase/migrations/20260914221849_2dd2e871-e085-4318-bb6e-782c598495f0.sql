-- ===== Workspaces (IA Builder) =====
do $$ begin
  if not exists (select 1 from pg_type where typname = 'nx_ws_role') then
    create type public.nx_ws_role as enum ('owner','admin','editor','member','viewer');
  end if;
end $$;

create table if not exists public.nx_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  prefix text not null,
  description text,
  logo_url text,
  locale text not null default 'pt-BR',
  timezone text not null default 'America/Sao_Paulo',
  status text not null default 'active',
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nx_workspaces_owner_idx on public.nx_workspaces(owner_id);

create table if not exists public.nx_ws_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.nx_ws_role not null default 'member',
  permissions jsonb not null default '{}'::jsonb,
  group_name text,
  is_guest boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table if not exists public.nx_ws_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  email text not null,
  role public.nx_ws_role not null default 'member',
  token text not null unique default replace(gen_random_uuid()::text,'-',''),
  status text not null default 'pending',
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nx_ws_invites_ws_idx on public.nx_ws_invites(workspace_id, status);

create table if not exists public.nx_ws_knowledge (
  workspace_id uuid primary key references public.nx_workspaces(id) on delete cascade,
  brand_name text,
  colors jsonb not null default '[]'::jsonb,
  typography jsonb not null default '{}'::jsonb,
  tone text,
  audience text,
  products text,
  services text,
  rules text,
  permanent_instructions text,
  references_files jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.nx_ws_activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  target_label text,
  result text not null default 'success',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists nx_ws_activity_ws_idx on public.nx_ws_activity(workspace_id, created_at desc);

create table if not exists public.nx_ws_audit (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  category text not null,
  event text not null,
  resource text,
  resource_id text,
  outcome text not null default 'success',
  severity text not null default 'info',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists nx_ws_audit_ws_idx on public.nx_ws_audit(workspace_id, created_at desc);

create table if not exists public.nx_ws_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.nx_ws_library (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  kind text not null,
  name text not null,
  description text,
  content jsonb not null default '{}'::jsonb,
  shared boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nx_ws_library_ws_idx on public.nx_ws_library(workspace_id, kind);

create table if not exists public.nx_ws_clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  name text not null,
  company text,
  email text,
  phone text,
  notes text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nx_ws_clients_ws_idx on public.nx_ws_clients(workspace_id);

create table if not exists public.nx_ws_automations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  name text not null,
  trigger_type text not null,
  action_type text not null,
  config jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nx_ws_automation_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  automation_id uuid not null references public.nx_ws_automations(id) on delete cascade,
  status text not null default 'success',
  message text,
  created_at timestamptz not null default now()
);
create index if not exists nx_ws_runs_idx on public.nx_ws_automation_runs(workspace_id, created_at desc);

create table if not exists public.nx_ws_notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null default 'general',
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nx_ws_notif_idx on public.nx_ws_notifications(workspace_id, user_id, created_at desc);

create table if not exists public.nx_ws_shares (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  resource_type text not null,
  resource_id text not null,
  mode text not null default 'view',
  token text not null unique default replace(gen_random_uuid()::text,'-',''),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists nx_ws_shares_idx on public.nx_ws_shares(workspace_id, created_at desc);

create table if not exists public.nx_ws_comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  resource_type text not null default 'project',
  resource_id text not null,
  author_id uuid references auth.users(id) on delete set null,
  body text not null,
  mentions jsonb not null default '[]'::jsonb,
  status text not null default 'open',
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nx_ws_comments_idx on public.nx_ws_comments(workspace_id, resource_id, created_at desc);

create table if not exists public.nx_ws_webhooks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nx_workspaces(id) on delete cascade,
  name text not null,
  url text not null,
  events jsonb not null default '[]'::jsonb,
  enabled boolean not null default true,
  secret text not null default replace(gen_random_uuid()::text,'-',''),
  last_status text,
  last_called_at timestamptz,
  created_at timestamptz not null default now()
);

-- Projetos pertencem a um workspace
alter table public.ai_builder_projects
  add column if not exists workspace_id uuid references public.nx_workspaces(id) on delete set null,
  add column if not exists folder_id uuid references public.nx_ws_folders(id) on delete set null,
  add column if not exists tags text[] not null default '{}',
  add column if not exists is_favorite boolean not null default false,
  add column if not exists assignee_id uuid references auth.users(id) on delete set null,
  add column if not exists deleted_at timestamptz;
create index if not exists ai_builder_projects_ws_idx on public.ai_builder_projects(workspace_id);

-- ===== Helpers (security definer, sem recursão de RLS) =====
create or replace function public.nx_ws_role_of(_workspace_id uuid, _user_id uuid)
returns public.nx_ws_role language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.nx_workspaces w where w.id = _workspace_id and w.owner_id = _user_id) then 'owner'::public.nx_ws_role
    else (select m.role from public.nx_ws_members m where m.workspace_id = _workspace_id and m.user_id = _user_id)
  end
$$;

create or replace function public.nx_ws_is_member(_workspace_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.nx_ws_role_of(_workspace_id, _user_id) is not null
$$;

create or replace function public.nx_ws_can_write(_workspace_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.nx_ws_role_of(_workspace_id, _user_id) in ('owner','admin','editor')
$$;

create or replace function public.nx_ws_can_admin(_workspace_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.nx_ws_role_of(_workspace_id, _user_id) in ('owner','admin')
$$;

-- ===== GRANTS =====
grant select, insert, update, delete on public.nx_workspaces to authenticated;
grant select, insert, update, delete on public.nx_ws_members to authenticated;
grant select, insert, update, delete on public.nx_ws_invites to authenticated;
grant select, insert, update, delete on public.nx_ws_knowledge to authenticated;
grant select on public.nx_ws_activity to authenticated;
grant select on public.nx_ws_audit to authenticated;
grant select, insert, update, delete on public.nx_ws_folders to authenticated;
grant select, insert, update, delete on public.nx_ws_library to authenticated;
grant select, insert, update, delete on public.nx_ws_clients to authenticated;
grant select, insert, update, delete on public.nx_ws_automations to authenticated;
grant select on public.nx_ws_automation_runs to authenticated;
grant select, update on public.nx_ws_notifications to authenticated;
grant select, insert, update, delete on public.nx_ws_shares to authenticated;
grant select, insert, update, delete on public.nx_ws_comments to authenticated;
grant select, insert, update, delete on public.nx_ws_webhooks to authenticated;
grant all on public.nx_workspaces, public.nx_ws_members, public.nx_ws_invites, public.nx_ws_knowledge,
  public.nx_ws_activity, public.nx_ws_audit, public.nx_ws_folders, public.nx_ws_library, public.nx_ws_clients,
  public.nx_ws_automations, public.nx_ws_automation_runs, public.nx_ws_notifications, public.nx_ws_shares,
  public.nx_ws_comments, public.nx_ws_webhooks to service_role;

-- ===== RLS =====
alter table public.nx_workspaces enable row level security;
alter table public.nx_ws_members enable row level security;
alter table public.nx_ws_invites enable row level security;
alter table public.nx_ws_knowledge enable row level security;
alter table public.nx_ws_activity enable row level security;
alter table public.nx_ws_audit enable row level security;
alter table public.nx_ws_folders enable row level security;
alter table public.nx_ws_library enable row level security;
alter table public.nx_ws_clients enable row level security;
alter table public.nx_ws_automations enable row level security;
alter table public.nx_ws_automation_runs enable row level security;
alter table public.nx_ws_notifications enable row level security;
alter table public.nx_ws_shares enable row level security;
alter table public.nx_ws_comments enable row level security;
alter table public.nx_ws_webhooks enable row level security;

drop policy if exists nx_ws_select on public.nx_workspaces;
create policy nx_ws_select on public.nx_workspaces for select to authenticated
  using (public.nx_ws_is_member(id, auth.uid()));
drop policy if exists nx_ws_insert on public.nx_workspaces;
create policy nx_ws_insert on public.nx_workspaces for insert to authenticated
  with check (owner_id = auth.uid());
drop policy if exists nx_ws_update on public.nx_workspaces;
create policy nx_ws_update on public.nx_workspaces for update to authenticated
  using (public.nx_ws_can_admin(id, auth.uid())) with check (public.nx_ws_can_admin(id, auth.uid()));
drop policy if exists nx_ws_delete on public.nx_workspaces;
create policy nx_ws_delete on public.nx_workspaces for delete to authenticated
  using (owner_id = auth.uid());

drop policy if exists nx_ws_members_select on public.nx_ws_members;
create policy nx_ws_members_select on public.nx_ws_members for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_members_admin on public.nx_ws_members;
create policy nx_ws_members_admin on public.nx_ws_members for all to authenticated
  using (public.nx_ws_can_admin(workspace_id, auth.uid()))
  with check (public.nx_ws_can_admin(workspace_id, auth.uid()));

drop policy if exists nx_ws_invites_admin on public.nx_ws_invites;
create policy nx_ws_invites_admin on public.nx_ws_invites for all to authenticated
  using (public.nx_ws_can_admin(workspace_id, auth.uid()))
  with check (public.nx_ws_can_admin(workspace_id, auth.uid()));

drop policy if exists nx_ws_knowledge_select on public.nx_ws_knowledge;
create policy nx_ws_knowledge_select on public.nx_ws_knowledge for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_knowledge_write on public.nx_ws_knowledge;
create policy nx_ws_knowledge_write on public.nx_ws_knowledge for all to authenticated
  using (public.nx_ws_can_write(workspace_id, auth.uid()))
  with check (public.nx_ws_can_write(workspace_id, auth.uid()));

drop policy if exists nx_ws_activity_select on public.nx_ws_activity;
create policy nx_ws_activity_select on public.nx_ws_activity for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));

drop policy if exists nx_ws_audit_select on public.nx_ws_audit;
create policy nx_ws_audit_select on public.nx_ws_audit for select to authenticated
  using (public.nx_ws_can_admin(workspace_id, auth.uid()));

drop policy if exists nx_ws_folders_select on public.nx_ws_folders;
create policy nx_ws_folders_select on public.nx_ws_folders for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_folders_write on public.nx_ws_folders;
create policy nx_ws_folders_write on public.nx_ws_folders for all to authenticated
  using (public.nx_ws_can_write(workspace_id, auth.uid()))
  with check (public.nx_ws_can_write(workspace_id, auth.uid()));

drop policy if exists nx_ws_library_select on public.nx_ws_library;
create policy nx_ws_library_select on public.nx_ws_library for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_library_write on public.nx_ws_library;
create policy nx_ws_library_write on public.nx_ws_library for all to authenticated
  using (public.nx_ws_can_write(workspace_id, auth.uid()))
  with check (public.nx_ws_can_write(workspace_id, auth.uid()));

drop policy if exists nx_ws_clients_select on public.nx_ws_clients;
create policy nx_ws_clients_select on public.nx_ws_clients for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_clients_write on public.nx_ws_clients;
create policy nx_ws_clients_write on public.nx_ws_clients for all to authenticated
  using (public.nx_ws_can_write(workspace_id, auth.uid()))
  with check (public.nx_ws_can_write(workspace_id, auth.uid()));

drop policy if exists nx_ws_automations_select on public.nx_ws_automations;
create policy nx_ws_automations_select on public.nx_ws_automations for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_automations_write on public.nx_ws_automations;
create policy nx_ws_automations_write on public.nx_ws_automations for all to authenticated
  using (public.nx_ws_can_admin(workspace_id, auth.uid()))
  with check (public.nx_ws_can_admin(workspace_id, auth.uid()));

drop policy if exists nx_ws_runs_select on public.nx_ws_automation_runs;
create policy nx_ws_runs_select on public.nx_ws_automation_runs for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));

drop policy if exists nx_ws_notif_own on public.nx_ws_notifications;
create policy nx_ws_notif_own on public.nx_ws_notifications for select to authenticated
  using (user_id = auth.uid());
drop policy if exists nx_ws_notif_read on public.nx_ws_notifications;
create policy nx_ws_notif_read on public.nx_ws_notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists nx_ws_shares_select on public.nx_ws_shares;
create policy nx_ws_shares_select on public.nx_ws_shares for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_shares_write on public.nx_ws_shares;
create policy nx_ws_shares_write on public.nx_ws_shares for all to authenticated
  using (public.nx_ws_can_write(workspace_id, auth.uid()))
  with check (public.nx_ws_can_write(workspace_id, auth.uid()));

drop policy if exists nx_ws_comments_select on public.nx_ws_comments;
create policy nx_ws_comments_select on public.nx_ws_comments for select to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()));
drop policy if exists nx_ws_comments_write on public.nx_ws_comments;
create policy nx_ws_comments_write on public.nx_ws_comments for all to authenticated
  using (public.nx_ws_is_member(workspace_id, auth.uid()) and (author_id = auth.uid() or public.nx_ws_can_admin(workspace_id, auth.uid())))
  with check (public.nx_ws_is_member(workspace_id, auth.uid()));

drop policy if exists nx_ws_webhooks_admin on public.nx_ws_webhooks;
create policy nx_ws_webhooks_admin on public.nx_ws_webhooks for all to authenticated
  using (public.nx_ws_can_admin(workspace_id, auth.uid()))
  with check (public.nx_ws_can_admin(workspace_id, auth.uid()));

-- updated_at
drop trigger if exists nx_ws_touch on public.nx_workspaces;
create trigger nx_ws_touch before update on public.nx_workspaces
  for each row execute function public.touch_updated_at();