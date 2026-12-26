-- F1 · RLS en todas las tablas + helper is_member. Idempotente (drop policy if exists + create).
-- Reglas de PROYECTO.md: lectura pública solo de catálogo activo; pedidos solo vía RPC;
-- escritura de catálogo y pedidos solo para miembros del mismo business_id.

-- Helper SECURITY DEFINER: evita recursión de RLS sobre memberships.
create or replace function public.is_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
  );
$$;

alter table public.businesses enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.rates enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- businesses: lectura pública solo activos; miembros leen/editan el suyo (aunque esté inactivo).
drop policy if exists businesses_lectura_publica on public.businesses;
create policy businesses_lectura_publica on public.businesses
  for select to anon, authenticated
  using (is_active = true);

drop policy if exists businesses_lectura_miembros on public.businesses;
create policy businesses_lectura_miembros on public.businesses
  for select to authenticated
  using (public.is_member(id));

drop policy if exists businesses_edicion_miembros on public.businesses;
create policy businesses_edicion_miembros on public.businesses
  for update to authenticated
  using (public.is_member(id))
  with check (public.is_member(id));

-- profiles: solo el propio usuario.
drop policy if exists profiles_lectura_propia on public.profiles;
create policy profiles_lectura_propia on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists profiles_alta_propia on public.profiles;
create policy profiles_alta_propia on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists profiles_edicion_propia on public.profiles;
create policy profiles_edicion_propia on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- memberships: anon no lee; miembros solo las de su negocio. Sin escritura desde el cliente.
drop policy if exists memberships_lectura_propio_negocio on public.memberships;
create policy memberships_lectura_propio_negocio on public.memberships
  for select to authenticated
  using (public.is_member(business_id));

-- categories: lectura pública solo de negocios activos; escritura solo miembros.
drop policy if exists categorias_lectura_publica on public.categories;
create policy categorias_lectura_publica on public.categories
  for select to anon, authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.is_active = true
  ));

drop policy if exists categorias_escritura_miembros on public.categories;
create policy categorias_escritura_miembros on public.categories
  for all to authenticated
  using (public.is_member(business_id))
  with check (public.is_member(business_id));

-- products: lectura pública solo activos de negocios activos; miembros ven/editan todo lo suyo.
drop policy if exists productos_lectura_publica on public.products;
create policy productos_lectura_publica on public.products
  for select to anon, authenticated
  using (
    is_active = true
    and exists (
      select 1 from public.businesses b
      where b.id = business_id and b.is_active = true
    )
  );

drop policy if exists productos_escritura_miembros on public.products;
create policy productos_escritura_miembros on public.products
  for all to authenticated
  using (public.is_member(business_id))
  with check (public.is_member(business_id));

-- rates: tabla global de lectura pública; escritura solo service_role (Edge Function, bypass RLS).
drop policy if exists rates_lectura_publica on public.rates;
create policy rates_lectura_publica on public.rates
  for select to anon, authenticated
  using (true);

-- orders: sin INSERT/DELETE desde el cliente (creación solo vía RPC create_order).
drop policy if exists orders_lectura_miembros on public.orders;
create policy orders_lectura_miembros on public.orders
  for select to authenticated
  using (public.is_member(business_id));

drop policy if exists orders_edicion_miembros on public.orders;
create policy orders_edicion_miembros on public.orders
  for update to authenticated
  using (public.is_member(business_id))
  with check (public.is_member(business_id));

-- order_items: lectura solo para miembros del negocio del pedido; escritura solo vía RPC.
drop policy if exists order_items_lectura_miembros on public.order_items;
create policy order_items_lectura_miembros on public.order_items
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and public.is_member(o.business_id)
  ));

-- Grants explícitos (espejo de los default privileges de Supabase; necesarios en Postgres pelado).
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;

revoke execute on function public.is_member(uuid) from public;
grant execute on function public.is_member(uuid) to authenticated, service_role;
