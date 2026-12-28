alter table public.nexora_creative_jobs
  add column if not exists provider_job_id text,
  add column if not exists provider text,
  add column if not exists media_type text,
  add column if not exists asset_path text,
  add column if not exists poll_count integer not null default 0;

drop policy if exists "creatives owner read" on storage.objects;
create policy "creatives owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'nexora-creatives' and (storage.foldername(name))[1] = auth.uid()::text);