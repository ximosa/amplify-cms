create table public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique
);

alter table public.categories enable row level security;
create policy categories_read on public.categories for select to anon, authenticated using (true);
grant select on public.categories to anon, authenticated;

insert into public.categories (name, slug) values
  ('Tecnología', 'tecnologia'),
  ('Diseño', 'diseno'),
  ('Negocio', 'negocio'),
  ('Ideas', 'ideas');
