-- posts.slug ya tiene un índice B-tree implícito por la restricción UNIQUE de la
-- migración inicial, así que no se duplica aquí.
create index if not exists media_assets_created_at_idx
  on public.media_assets (created_at desc);

-- NOT VALID comprueba las filas nuevas sin fallar por datos históricos ya existentes.
-- La validación completa se puede ejecutar después de limpiar datos antiguos:
--   alter table public.posts validate constraint posts_slug_format;
alter table public.posts
  add constraint posts_slug_format
  check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$') not valid;
