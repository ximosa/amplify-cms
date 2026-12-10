create table public.post_categories (
  post_id bigint not null references public.posts(id) on delete cascade,
  category_id bigint not null references public.categories(id) on delete cascade,
  primary key (post_id, category_id)
);

create index post_categories_category_id_idx on public.post_categories (category_id);
alter table public.post_categories enable row level security;
create policy post_categories_select on public.post_categories for select to anon, authenticated
  using (
    exists (select 1 from public.posts p where p.id = post_id and
      (p.status = 'published' or p.author_id = (select auth.uid())))
  );
create policy post_categories_insert on public.post_categories for insert to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));
create policy post_categories_delete on public.post_categories for delete to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));
grant select on public.post_categories to anon;
grant select, insert, delete on public.post_categories to authenticated;
