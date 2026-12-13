-- Tabla de roles del sistema (super_admin, editor, author, reader)
create table public.roles (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.roles enable row level security;

-- Cualquiera autenticado puede leer los roles (para mostrarlos en UI)
create policy roles_read on public.roles for select to anon, authenticated
  using (true);

grant select on public.roles to anon, authenticated;

-- Relación muchos-a-muchos entre usuarios y roles
create table public.user_roles (
  user_id text not null references auth."user"(id) on delete cascade,
  role_id bigint not null references public.roles(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by text references auth."user"(id),
  primary key (user_id, role_id)
);

alter table public.user_roles enable row level security;

-- Los usuarios pueden leer sus propios roles
create policy user_roles_own_select on public.user_roles for select to authenticated
  using ((select auth.uid()) = user_id);

-- Solo super_admin puede gestionar asignaciones de roles
create policy user_roles_manage on public.user_roles for all to authenticated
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

grant select on public.user_roles to authenticated;
grant insert, update, delete on public.user_roles to authenticated;

-- Insertar roles por defecto del sistema
insert into public.roles (name, slug, description, is_system) values
  ('Super Administrador', 'super_admin', 'Acceso total al CMS: gestiona usuarios, roles, publicar cualquier contenido, configurar el sitio.', true),
  ('Editor', 'editor', 'Puede crear, editar y publicar artículos propios y de otros usuarios. Gestiona categorías y etiquetas.', true),
  ('Autor', 'author', 'Puede crear y editar sus propios artículos, pero no puede publicar sin aprobación de un editor.', true),
  ('Lector', 'reader', 'Solo puede leer contenido publicado. Rol por defecto para usuarios registrados.', true);