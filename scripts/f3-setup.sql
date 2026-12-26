-- F3 · Dueños demo: ejecutar DESPUÉS de crear los 2 usuarios en el dashboard
-- (Authentication → Users → Add user, con "Auto Confirm User" activado).
-- Emails esperados: owner-a@catalogo-ve.demo y owner-b@catalogo-ve.demo
-- (si usaste otros, cambia los emails aquí y en .env). Idempotente.

insert into public.profiles (id, full_name)
select u.id, 'Dueño Demo A' from auth.users u where u.email = 'owner-a@catalogo-ve.demo'
on conflict (id) do nothing;

insert into public.profiles (id, full_name)
select u.id, 'Dueño Demo B' from auth.users u where u.email = 'owner-b@catalogo-ve.demo'
on conflict (id) do nothing;

insert into public.memberships (business_id, user_id, role)
select b.id, u.id, 'owner' from public.businesses b, auth.users u
where b.slug = 'bodega-demo' and u.email = 'owner-a@catalogo-ve.demo'
on conflict do nothing;

insert into public.memberships (business_id, user_id, role)
select b.id, u.id, 'owner' from public.businesses b, auth.users u
where b.slug = 'arepera-demo' and u.email = 'owner-b@catalogo-ve.demo'
on conflict do nothing;
