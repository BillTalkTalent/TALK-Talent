-- Lets members submit photos from events/community moments and shows an
-- admin-approved selection in a carousel on the dashboard. Submissions are
-- gated through admin review before they're publicly visible, same
-- member-submits/admin-approves shape as topic_suggestions (058) and
-- vendor_suggestions (010) — nothing a member uploads is shown platform-wide
-- without a human looking at it first.

create table if not exists public.community_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  image_path text not null,
  caption text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null
);

alter table public.community_photos enable row level security;

create policy "community_photos_approved_select" on public.community_photos
  for select to authenticated using (status = 'approved');

create policy "community_photos_own_select" on public.community_photos
  for select to authenticated using (user_id = auth.uid());

create policy "community_photos_admin_select" on public.community_photos
  for select to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "community_photos_own_insert" on public.community_photos
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending');

create policy "community_photos_own_delete" on public.community_photos
  for delete to authenticated using (user_id = auth.uid() and status = 'pending');

create policy "community_photos_admin_update" on public.community_photos
  for update to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "community_photos_admin_delete" on public.community_photos
  for delete to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create index if not exists idx_community_photos_status on public.community_photos (status, created_at desc);
create index if not exists idx_community_photos_user on public.community_photos (user_id);

-- Storage bucket for the uploaded files. Public read (approved photos need
-- a public URL for the carousel); insert/delete restricted to the
-- uploader's own folder (path is `{user_id}/...`) by matching auth.uid()
-- against the first path segment.

insert into storage.buckets (id, name, public)
values ('community-photos', 'community-photos', true)
on conflict (id) do nothing;

create policy "Community photos are publicly viewable"
  on storage.objects for select
  using (bucket_id = 'community-photos');

create policy "Members can upload their own community photos"
  on storage.objects for insert
  with check (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Members can delete their own community photos"
  on storage.objects for delete
  using (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Admins can delete any community photo file"
  on storage.objects for delete
  using (
    bucket_id = 'community-photos'
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );
