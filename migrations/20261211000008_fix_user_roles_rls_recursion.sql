-- Evita recursión de RLS: la política de user_roles no debe consultar
-- user_roles directamente bajo las mismas políticas.
create or replace function public.current_user_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = (select auth.uid())
      and r.slug = 'super_admin'
  );
$$;

revoke all on function public.current_user_is_super_admin() from public;
grant execute on function public.current_user_is_super_admin() to authenticated;

drop policy if exists user_roles_manage on public.user_roles;
create policy user_roles_manage on public.user_roles for all to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));

-- user_roles.user_id es text y auth.uid() devuelve uuid: convertir el UUID
-- explícitamente evita errores de operador al evaluar las políticas.
drop policy if exists user_roles_own_select on public.user_roles;
create policy user_roles_own_select on public.user_roles for select to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to anon, authenticated
  using (
    status = 'published'
    or (select auth.uid())::text = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  );

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (
    (select auth.uid())::text = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  );

drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (
    (select auth.uid())::text = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  )
  with check (
    (select auth.uid())::text = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  );

drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (
    (select auth.uid())::text = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  );

-- Reutiliza el helper seguro también en las tablas administrables del CMS.
drop policy if exists content_types_manage on public.content_types;
create policy content_types_manage on public.content_types for all to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));

drop policy if exists content_fields_manage on public.content_fields;
create policy content_fields_manage on public.content_fields for all to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));

drop policy if exists tags_manage on public.tags;
create policy tags_manage on public.tags for all to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));
