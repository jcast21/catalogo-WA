-- D-03: prepara el negocio del smoke real (idempotente).
-- Ejecutar en el SQL Editor de Supabase después de las migraciones + seed.
insert into public.businesses (id, slug, name, whatsapp_phone, rate_source, theme_color)
values ('99999999-9999-9999-9999-999999999999', 'smoke-test', 'Negocio Smoke', '584140000000', 'oficial', '#047857')
on conflict (id) do nothing;

insert into public.products (id, business_id, name, price_usd, stock, is_active)
values
  ('99999999-9999-9999-9999-999999999001', '99999999-9999-9999-9999-999999999999', 'Producto smoke libre', 1.50, null, true),
  ('99999999-9999-9999-9999-999999999002', '99999999-9999-9999-9999-999999999999', 'Producto smoke stock 2', 1.00, 2, true),
  ('99999999-9999-9999-9999-999999999003', '99999999-9999-9999-9999-999999999999', 'Producto smoke agotado', 1.00, 0, true)
on conflict (id) do nothing;

-- Tasa oficial de respaldo solo si no existe ninguna (el seed demo ya trae una).
insert into public.rates (source, value, source_updated_at, fetched_at)
select 'oficial', 100, now(), now()
where not exists (select 1 from public.rates where source = 'oficial');
