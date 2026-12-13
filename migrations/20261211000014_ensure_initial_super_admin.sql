-- Reintenta asignar el rol inicial incluso si la cuenta se creó después
-- de que se aplicara la migración de roles original.
insert into public.user_roles (user_id, role_id)
select u.id::text, r.id
from auth."user" as u
cross join public.roles as r
where lower(trim(u.email)) = lower('ximosa@gmail.com')
  and r.slug = 'super_admin'
on conflict (user_id, role_id) do nothing;
