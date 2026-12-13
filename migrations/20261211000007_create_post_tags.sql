-- Tabla junction para relación muchos-a-muchos entre posts y tags

create table public.post_tags (
  post_id bigint not null references public.posts(id) on delete cascade,
  tag_id bigint not null references public.tags(id) on delete cascade,
  primary key (post_id, tag_id),
  created_at timestamptz not null default now()
);

alter table public.post_tags enable row level security;

create policy post_tags_read on public.post_tags for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.status = 'published' or (select auth.uid()) = p.author_id)
    )
  );

create policy post_tags_manage on public.post_tags for all to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  )
  with check (
    exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = (select auth.uid())
        and r.slug in ('super_admin', 'editor')
    )
  );

grant select on public.post_tags to anon, authenticated;
grant insert, update, delete on public.post_tags to authenticated;

create index post_tags_tag_id_idx on public.post_tags (tag_id);
create index post_posts_post_id_idx on public.post_tags (post_id);