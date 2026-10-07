create table public.pf_patients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  name text not null, birth_date date, cpf text, email text, phone text, whatsapp text,
  address text, emergency_contact text, admin_notes text, start_date date default current_date,
  session_price numeric(10,2) default 0, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.pf_appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  patient_id uuid not null references public.pf_patients(id) on delete cascade,
  starts_at timestamptz not null, duration_min int not null default 50,
  modality text not null default 'presencial', status text not null default 'aguardando',
  price numeric(10,2) not null default 0, paid boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.pf_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  patient_id uuid not null references public.pf_patients(id) on delete cascade,
  session_date date not null default current_date, modality text default 'presencial',
  theme text, observations text, evolution text, next_plan text, private_notes text,
  mood int, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.pf_record_history (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.pf_records(id) on delete cascade,
  owner_id uuid not null, snapshot jsonb not null, changed_at timestamptz not null default now()
);
create table public.pf_access_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  action text not null, target text, created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.pf_patients, public.pf_appointments, public.pf_records to authenticated;
grant select on public.pf_record_history to authenticated;
grant select, insert on public.pf_access_logs to authenticated;
grant all on public.pf_patients, public.pf_appointments, public.pf_records, public.pf_record_history, public.pf_access_logs to service_role;
alter table public.pf_patients enable row level security;
alter table public.pf_appointments enable row level security;
alter table public.pf_records enable row level security;
alter table public.pf_record_history enable row level security;
alter table public.pf_access_logs enable row level security;
create policy pf_pat_own on public.pf_patients for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy pf_app_own on public.pf_appointments for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and exists (select 1 from public.pf_patients p where p.id = patient_id and p.owner_id = auth.uid()));
create policy pf_rec_own on public.pf_records for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and exists (select 1 from public.pf_patients p where p.id = patient_id and p.owner_id = auth.uid()));
create policy pf_hist_own on public.pf_record_history for select to authenticated using (owner_id = auth.uid());
create policy pf_log_read on public.pf_access_logs for select to authenticated using (owner_id = auth.uid());
create policy pf_log_ins on public.pf_access_logs for insert to authenticated with check (owner_id = auth.uid());
create or replace function public.pf_record_versioning() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.pf_record_history(record_id, owner_id, snapshot) values (old.id, old.owner_id, to_jsonb(old));
  new.updated_at := now();
  return new;
end $$;
create trigger pf_records_hist before update on public.pf_records for each row execute function public.pf_record_versioning();