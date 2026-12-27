SELECT public.nx_exec_saas_migration('f2022600-0199-4cd0-9911-768504fede20'::uuid, NULL::uuid, 1, '48df0c962c2f987179252a514e3121846646b19c255f0d1cb3bfbece9914330f', 'sx_v2f202260001', ARRAY[
'create table if not exists public.sx_v2f202260001_registros (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), nome text not null, valor numeric(14,2) check (valor >= 0), created_at timestamptz not null default now());',
'grant select, insert, update, delete on public.sx_v2f202260001_registros to authenticated;',
'grant select, insert, update, delete on public.sx_v2f202260001_registros to service_role;',
'alter table public.sx_v2f202260001_registros enable row level security;',
'create policy "registros_own" on public.sx_v2f202260001_registros for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);',
'create index if not exists sx_v2f202260001_registros_uidx on public.sx_v2f202260001_registros (user_id, created_at desc);'
]::text[]);