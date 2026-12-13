-- Tabla de entradas de contenido (polimórficas por tipo)

create table public.content_entries (
  id bigint generated always as identity primary key,
  content_type_id bigint not null references public.content_types(id) on delete cascade,
  author_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  title text not null,
  slug text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'scheduled', 'archived', 'review')),
  published_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_type_id, slug)
);

alter table public.content_entries enable row level security;

create index content_entries_type_idx on public.content_entries (content_type_id);
create index content_entries_author_idx on public.content_entries (author_id);
create index content_entries_status_idx on public.content_entries (status, created_at desc);

-- Lectura pública: solo entradas publicadas y cuya fecha ya llegó
create policy content_entries_public_read on public.content_entries for select to anon
  using (
    status = 'published'
    and (published_at is null or published_at <= now())
  );

-- Autenticados: ven sus propias entradas o todas si son editor/super_admin
create policy content_entries_auth_read on public.content_entries for select to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

-- Inserción: autor o editor/super_admin
create policy content_entries_insert on public.content_entries for insert to authenticated
  with check (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

-- Actualización: autor de la entrada, o editor/super_admin
create policy content_entries_update on public.content_entries for update to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  )
  with check (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

-- Eliminación: autor o editor/super_admin
create policy content_entries_delete on public.content_entries for delete to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

grant select on public.content_entries to anon, authenticated;
grant insert, update, delete on public.content_entries to authenticated;
grant usage, select on sequence public.content_entries_id_seq to authenticated;

-- Trigger para updated_at en content_entries
create trigger content_entries_set_updated_at before update on public.content_entries
  for each row execute function public.set_updated_at();