drop policy if exists nx_ws_select on public.nx_workspaces;
create policy nx_ws_select on public.nx_workspaces
for select to authenticated
using (owner_id = auth.uid() or public.nx_ws_is_member(id, auth.uid()));