-- Workflow de publicación: nuevos estados y fecha de publicación programada

-- 1. Añadir columna published_at (null = publicar inmediatamente al pasar a published)
alter table public.posts
  add column if not exists published_at timestamptz;

-- 2. Actualizar constraint de estado para incluir scheduled, archived, review
alter table public.posts
  drop constraint if exists posts_status_check;

alter table public.posts
  add constraint posts_status_check
  check (status in ('draft', 'published', 'scheduled', 'archived', 'review'));

-- 3. Índice para consultas de publicaciones programadas (estado + fecha)
create index if not exists posts_scheduled_idx
  on public.posts (status, published_at)
  where status in ('scheduled', 'published');

-- 4. Comentario de documentación
comment on column public.posts.published_at is
  'Fecha y hora en que el post se vuelve visible públicamente. NULL = publicar inmediatamente al pasar a published.';