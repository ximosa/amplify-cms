-- Concede super_admin a la cuenta inicial si ya existe en Auth.
-- La restricción primaria hace que sea seguro ejecutar esta migración una sola vez.
insert into public.user_roles (user_id, role_id)
select u.id, r.id
from auth."user" u
cross join public.roles r
where lower(u.email) = lower('ximosa@gmail.com')
  and r.slug = 'super_admin'
on conflict (user_id, role_id) do nothing;
