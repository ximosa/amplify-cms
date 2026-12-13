-- Expone únicamente correo e ID de cuentas existentes a super administradores.
-- La tabla auth.user no se consulta directamente desde el navegador.
create or replace function public.list_active_auth_users()
returns table (user_id text, email text)
language sql
stable
security definer
set search_path = ''
as $fn$
  select u.id::text, u.email::text
  from auth."user" as u
  where u.email is not null
    and (select public.current_user_is_super_admin())
  order by u.email;
$fn$;

revoke all on function public.list_active_auth_users() from public;
grant execute on function public.list_active_auth_users() to authenticated;
