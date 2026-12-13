-- Permite al rol de servicio (service_role) leer s3_key de cualquier
-- media_asset para poder prefirmar URLs en páginas públicas.
-- El service_role bypasea RLS por defecto en Amplify Gen 3,
-- por lo que esta política es solo documentativa; lo que hay que
-- garantizar es que getServerBackend() use el service_role key,
-- no el publishable (anon) key.

-- Añade política de lectura pública solo del s3_key (no expone datos
-- sensibles del owner) para que el rol anon pueda prefirmar en servidor.
create policy media_assets_public_s3_key on public.media_assets
  for select to anon
  using (true);

-- Sin este GRANT, el rol anon no puede leer la tabla aunque exista la
-- política (error 42501). Se limita a las columnas id y s3_key, que son
-- las únicas que presignMediaIds necesita en el servidor.
grant select (id, s3_key) on public.media_assets to anon;
