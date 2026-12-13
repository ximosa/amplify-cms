-- Permite gestionar las categorías desde el CMS a editores y superiores.
create policy categories_manage on public.categories for all to authenticated
  using (
    exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  )
  with check (
    exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())::text
        and r.slug in ('super_admin', 'editor')
    )
  );

grant insert, update, delete on public.categories to authenticated;
grant usage, select on sequence public.categories_id_seq to authenticated;
