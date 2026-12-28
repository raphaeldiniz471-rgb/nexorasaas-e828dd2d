-- Central de Recursos passa a ser biblioteca pessoal: cada pessoa so ve o que ela mesma criou.
alter table public.resource_items add column if not exists owner_id uuid;
alter table public.resource_items alter column owner_id set default auth.uid();

-- remove a leitura liberada para qualquer conta autenticada
 drop policy if exists "auth read resources" on public.resource_items;

drop policy if exists "owner read resources" on public.resource_items;
create policy "owner read resources" on public.resource_items
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists "owner insert resources" on public.resource_items;
create policy "owner insert resources" on public.resource_items
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "owner update resources" on public.resource_items;
create policy "owner update resources" on public.resource_items
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "owner delete resources" on public.resource_items;
create policy "owner delete resources" on public.resource_items
  for delete to authenticated using (owner_id = auth.uid());

-- visitantes sem conta nao tem nenhum acesso
revoke all on public.resource_items from anon;