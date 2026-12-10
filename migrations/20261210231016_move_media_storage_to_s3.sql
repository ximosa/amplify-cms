-- Reemplaza el almacenamiento binario (Base64) de media_assets por objetos en S3.
-- Los objetos existentes no se pueden mover a S3 desde SQL. Si la tabla tiene filas,
-- exporta esos archivos y vuelve a subirlos antes de aplicar esta migración: las filas
-- antiguas se eliminan para poder exigir s3_key NOT NULL.
alter table public.media_assets drop column content_base64;

alter table public.media_assets add column s3_key text;
alter table public.media_assets add column size_bytes integer;

delete from public.media_assets where s3_key is null;

alter table public.media_assets alter column s3_key set not null;

alter table public.media_assets add constraint media_assets_s3_key_not_empty
  check (length(s3_key) > 0);
alter table public.media_assets add constraint media_assets_size_bytes_positive
  check (size_bytes is null or size_bytes > 0);
