create table public.contact_messages (
  id          bigint primary key generated always as identity,
  name        text not null check (length(trim(name)) between 1 and 120),
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject     text not null check (length(trim(subject)) between 1 and 160),
  message     text not null check (length(trim(message)) between 10 and 3000),
  ip          text,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

-- Solo super_admin puede leer los mensajes desde el admin
create policy contact_messages_admin_read on public.contact_messages
  for select to authenticated
  using ((select public.current_user_is_super_admin()));

-- Solo super_admin puede marcar mensajes como leídos (PATCH /api/contact/[id])
create policy contact_messages_admin_update on public.contact_messages
  for update to authenticated
  using ((select public.current_user_is_super_admin()))
  with check ((select public.current_user_is_super_admin()));

-- El servidor (service_role) inserta sin restricción de RLS
-- (el endpoint usa getServerBackend con service role key).
-- Aunque service_role bypassa RLS (rolbypassrls), en PostgreSQL sigue
-- necesitando el GRANT de tabla; sin él la inserción devuelve 42501.
grant select, insert, update on public.contact_messages to service_role;
grant select, update on public.contact_messages to authenticated;
