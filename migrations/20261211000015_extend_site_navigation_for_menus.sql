-- Extiende site_navigation para el gestor de menús estilo WordPress (Apariencia → Menús).
-- Cada fila es un elemento de un menú (menu_slug). Si page_entry_id es null,
-- el elemento es un enlace personalizado (url + label obligatorios).
-- is_header marca el menú asignado a la ubicación «Menú del Header» del sitio público.
alter table public.site_navigation
  add column if not exists menu_slug text not null default 'principal',
  add column if not exists label text,
  add column if not exists url text,
  add column if not exists open_new_tab boolean not null default false,
  add column if not exists is_header boolean not null default false;

update public.site_navigation set is_header = true where menu_slug = 'principal';

alter table public.site_navigation alter column page_entry_id drop not null;

alter table public.site_navigation drop constraint if exists site_navigation_page_entry_id_key;

create unique index if not exists site_navigation_menu_page_key
  on public.site_navigation (menu_slug, page_entry_id)
  where page_entry_id is not null;

alter table public.site_navigation
  drop constraint if exists site_navigation_item_check;
alter table public.site_navigation
  add constraint site_navigation_item_check check (
    page_entry_id is not null
    or (url is not null and btrim(url) <> '' and label is not null and btrim(label) <> '')
  );

create index if not exists site_navigation_menu_position_idx
  on public.site_navigation (menu_slug, position);
