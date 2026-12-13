-- Tipos de contenido personalizados y sus entradas

-- 1. Tabla de tipos de contenido (páginas, portafolio, productos, eventos, etc.)
create table public.content_types (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.content_types enable row level security;

create policy content_types_read on public.content_types for select to anon, authenticated
  using (true);

create policy content_types_manage on public.content_types for all to authenticated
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

grant select on public.content_types to anon, authenticated;
grant insert, update, delete on public.content_types to authenticated;
grant usage, select on sequence public.content_types_id_seq to authenticated;

-- 2. Tabla de campos personalizados por tipo de contenido
create table public.content_fields (
  id bigint generated always as identity primary key,
  content_type_id bigint not null references public.content_types(id) on delete cascade,
  name text not null,
  slug text not null,
  field_type text not null check (field_type in ('text', 'textarea', 'rich_text', 'image', 'date', 'boolean', 'number', 'select')),
  required boolean not null default false,
  default_value text,
  options text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.content_fields enable row level security;

create policy content_fields_read on public.content_fields for select to anon, authenticated
  using (true);

create policy content_fields_manage on public.content_fields for all to authenticated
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

grant select on public.content_fields to anon, authenticated;
grant insert, update, delete on public.content_fields to authenticated;
grant usage, select on sequence public.content_fields_id_seq to authenticated;

create index content_fields_type_idx on public.content_fields (content_type_id);
create unique index content_fields_type_slug_idx on public.content_fields (content_type_id, slug);