-- Tabla de etiquetas (tags) para contenido
create table public.tags (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique,
  content_type_id bigint not null references public.content_types(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tags enable row level security;

create policy tags_read on public.tags for select to anon, authenticated
  using (true);

create policy tags_manage on public.tags for all to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug = 'super_admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug = 'super_admin'
    )
  );

grant select on public.tags to anon, authenticated;
grant insert, update, delete on public.tags to authenticated;
grant usage, select on sequence public.tags_id_seq to authenticated;

-- Índice para búsquedas por tag
create index tags_slug_idx on public.tags (slug);
create index tags_content_type_id_idx on public.tags (content_type_id);

-- Comentario
comment on column public.tags.slug is 'Identificador único para URLs amigables (ej: tecnologia, diseno, negocio)';