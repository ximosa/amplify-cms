-- Las políticas de posts se consultan también desde sesiones anónimas. Mover
-- la lectura de user_roles a SECURITY DEFINER evita exigir acceso directo
-- a esa tabla a los visitantes del sitio.
create or replace function public.current_user_has_any_role(p_slugs text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = (select auth.uid())::text
      and r.slug = any (p_slugs)
  );
$fn$;

revoke all on function public.current_user_has_any_role(text[]) from public;
grant execute on function public.current_user_has_any_role(text[]) to anon, authenticated;

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to anon, authenticated
  using (
    status = 'published'
    and (published_at is null or published_at <= now())
    or (select auth.uid())::text = author_id
    or (select public.current_user_has_any_role(array['super_admin', 'editor']))
  );

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (
    (select auth.uid())::text = author_id
    or (select public.current_user_has_any_role(array['super_admin', 'editor']))
  );

drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (
    (select auth.uid())::text = author_id
    or (select public.current_user_has_any_role(array['super_admin', 'editor']))
  )
  with check (
    (select auth.uid())::text = author_id
    or (select public.current_user_has_any_role(array['super_admin', 'editor']))
  );

drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (
    (select auth.uid())::text = author_id
    or (select public.current_user_has_any_role(array['super_admin', 'editor']))
  );

drop policy if exists post_categories_select on public.post_categories;
create policy post_categories_select on public.post_categories for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (
          (p.status = 'published' and (p.published_at is null or p.published_at <= now()))
          or p.author_id = (select auth.uid())::text
          or (select public.current_user_has_any_role(array['super_admin', 'editor']))
        )
    )
  );

drop policy if exists post_categories_insert on public.post_categories;
create policy post_categories_insert on public.post_categories for insert to authenticated
  with check (
    exists (
      select 1 from public.posts p where p.id = post_id
        and (p.author_id = (select auth.uid())::text
          or (select public.current_user_has_any_role(array['super_admin', 'editor'])))
    )
  );

drop policy if exists post_categories_delete on public.post_categories;
create policy post_categories_delete on public.post_categories for delete to authenticated
  using (
    exists (
      select 1 from public.posts p where p.id = post_id
        and (p.author_id = (select auth.uid())::text
          or (select public.current_user_has_any_role(array['super_admin', 'editor'])))
    )
  );
