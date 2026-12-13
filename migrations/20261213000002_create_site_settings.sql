create table public.site_settings (
  key   text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

-- Lectura pública (título y descripción los necesita el frontend anónimo)
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated using (true);

-- Solo super_admin puede escribir
create policy site_settings_admin_write on public.site_settings
  for all to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));

grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

-- Valores iniciales (tomados de src/config/site.ts)
insert into public.site_settings (key, value) values
  ('site_title',       'Cuaderno'),
  ('site_description', 'Ideas claras, historias que merecen quedarse.')
on conflict (key) do nothing;
