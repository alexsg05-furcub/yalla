begin;

create table if not exists public.yalla_study (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.yalla_study enable row level security;
revoke all on public.yalla_study from anon, authenticated;
grant select, insert, update on public.yalla_study to authenticated;

drop policy if exists "YALLA reads own study" on public.yalla_study;
create policy "YALLA reads own study" on public.yalla_study
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "YALLA inserts own study" on public.yalla_study;
create policy "YALLA inserts own study" on public.yalla_study
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "YALLA updates own study" on public.yalla_study;
create policy "YALLA updates own study" on public.yalla_study
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit)
values ('yalla-media', 'yalla-media', false, 50000000)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "YALLA reads own media" on storage.objects;
create policy "YALLA reads own media" on storage.objects
  for select to authenticated using (
    bucket_id = 'yalla-media' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "YALLA inserts own media" on storage.objects;
create policy "YALLA inserts own media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'yalla-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) ~ '^[a-f0-9]{64}$'
  );

commit;
