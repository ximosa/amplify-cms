create table public.posts (
  id bigint generated always as identity primary key,
  author_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  title text not null,
  slug text not null unique,
  content text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_author_id_idx on public.posts (author_id);
create index posts_status_created_at_idx on public.posts (status, created_at desc);

create function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger posts_set_updated_at before update on public.posts
  for each row execute function public.set_updated_at();

alter table public.posts enable row level security;
create policy posts_select on public.posts for select to anon, authenticated
  using (status = 'published' or (select auth.uid()) = author_id);
create policy posts_insert on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy posts_update on public.posts for update to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);
create policy posts_delete on public.posts for delete to authenticated
  using ((select auth.uid()) = author_id);

grant select on public.posts to anon;
grant select, insert, update, delete on public.posts to authenticated;
grant usage, select on sequence public.posts_id_seq to authenticated;
