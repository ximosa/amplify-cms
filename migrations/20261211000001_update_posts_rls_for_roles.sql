-- Actualizar políticas RLS de posts para considerar roles del sistema

-- Los super_admin y editors pueden ver TODOS los posts (incluidos borradores y programados)
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to anon, authenticated
  using (
    status = 'published'
    or (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

-- Los super_admin y editors pueden insertar posts para cualquier autor
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

-- Los super_admin y editors pueden editar cualquier post; authors solo los suyos
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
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

-- Los super_admin y editors pueden borrar cualquier post
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );