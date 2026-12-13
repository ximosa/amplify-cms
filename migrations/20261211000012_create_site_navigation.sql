-- Páginas publicadas seleccionables para el menú principal.
create table public.site_navigation (
  id bigint generated always as identity primary key,
  page_entry_id bigint not null unique references public.content_entries(id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.site_navigation enable row level security;
create policy site_navigation_public_read on public.site_navigation for select to anon, authenticated
  using (true);
create policy site_navigation_manage on public.site_navigation for all to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));

grant select on public.site_navigation to anon, authenticated;
grant insert, update, delete on public.site_navigation to authenticated;
grant usage, select on sequence public.site_navigation_id_seq to authenticated;
