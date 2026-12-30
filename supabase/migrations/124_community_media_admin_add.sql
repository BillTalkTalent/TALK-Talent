-- Lets admins add photos AND videos directly to the community carousel,
-- bypassing the member-submit/admin-approve queue (migration 123) since the
-- admin adding it IS the approval. Reuses the same community_photos table
-- and storage bucket rather than a parallel one.

alter table public.community_photos
  add column if not exists media_type text not null default 'image'
  check (media_type in ('image', 'video'));

create policy "community_photos_admin_insert" on public.community_photos
  for insert to authenticated with check (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Admins can upload community media directly"
  on storage.objects for insert
  with check (
    bucket_id = 'community-photos'
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );
