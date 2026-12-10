create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  file_name text not null check (octet_length(file_name) <= 255),
  content_type text not null check (content_type in ('image/webp', 'image/png', 'image/jpeg')),
  content_base64 text not null check (octet_length(content_base64) between 4 and 819200),
  created_at timestamptz not null default now()
);

create index media_assets_owner_id_idx on public.media_assets (owner_id);
alter table public.media_assets enable row level security;

create policy media_assets_owner_select on public.media_assets for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy media_assets_owner_insert on public.media_assets for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy media_assets_owner_delete on public.media_assets for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, delete on public.media_assets to authenticated;
