-- Seed demo de F1 (idempotente: on conflict do nothing). 2 negocios × 8 productos.
-- Valores de tasa DEMO (no son cotizaciones reales); sync-rates (F4) las reemplaza cada 6 h.

insert into public.businesses (id, slug, name, whatsapp_phone, rate_source, theme_color)
values
  ('11111111-1111-1111-1111-111111111111', 'bodega-demo', 'Bodega Demo La Esquina', '584141234567', 'oficial', '#047857'),
  ('22222222-2222-2222-2222-222222222222', 'arepera-demo', 'Arepera Demo El Sabor', '584241234567', 'paralelo', '#b45309')
on conflict (id) do nothing;

insert into public.categories (id, business_id, name, sort)
values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', '11111111-1111-1111-1111-111111111111', 'Despensa', 1),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', '11111111-1111-1111-1111-111111111111', 'Lácteos', 2),
  ('bbbbbbbb-0000-0000-0000-0000000000c1', '22222222-2222-2222-2222-222222222222', 'Arepas', 1),
  ('bbbbbbbb-0000-0000-0000-0000000000c2', '22222222-2222-2222-2222-222222222222', 'Bebidas', 2)
on conflict (id) do nothing;

insert into public.products (id, business_id, category_id, name, description, price_usd, unit, sort)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'Harina PAN 1 kg', 'Harina de maíz precocida', 1.50, 'unidad', 1),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'Arroz 1 kg', 'Arroz blanco tipo 1', 1.20, 'unidad', 2),
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'Aceite 1 L', 'Aceite vegetal', 3.00, 'unidad', 3),
  ('aaaaaaaa-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c2', 'Queso blanco 500 g', 'Queso blanco duro', 4.50, 'unidad', 4),
  ('aaaaaaaa-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'Café 250 g', 'Café molido', 2.80, 'unidad', 5),
  ('aaaaaaaa-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'Azúcar 1 kg', 'Azúcar refinada', 1.10, 'unidad', 6),
  ('aaaaaaaa-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'Caraotas 500 g', 'Caraotas negras', 1.80, 'unidad', 7),
  ('aaaaaaaa-0000-0000-0000-000000000008', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-0000000000c2', 'Leche en polvo 400 g', 'Leche completa en polvo', 5.00, 'unidad', 8),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c1', 'Arepa reina', 'Pollo, aguacate y queso', 3.50, 'unidad', 1),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c1', 'Arepa pabellón', 'Carne mechada, caraotas y tajadas', 4.00, 'unidad', 2),
  ('bbbbbbbb-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c1', 'Arepa dominó', 'Caraotas y queso', 2.50, 'unidad', 3),
  ('bbbbbbbb-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c1', 'Arepa de queso', 'Queso blanco rallado', 2.00, 'unidad', 4),
  ('bbbbbbbb-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c2', 'Jugo natural 500 ml', 'Naranja o guayaba', 1.50, 'unidad', 5),
  ('bbbbbbbb-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c2', 'Agua mineral 600 ml', 'Agua mineral', 0.80, 'unidad', 6),
  ('bbbbbbbb-0000-0000-0000-000000000007', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c2', 'Café con leche', 'Café con leche caliente', 1.20, 'unidad', 7),
  ('bbbbbbbb-0000-0000-0000-000000000008', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-0000000000c1', 'Quesillo', 'Postre del día', 2.20, 'unidad', 8)
on conflict (id) do nothing;

insert into public.rates (id, source, value, source_updated_at, fetched_at)
values
  ('eeeeeeee-0000-0000-0000-000000000001', 'oficial', 100.0000, now(), now()),
  ('eeeeeeee-0000-0000-0000-000000000002', 'paralelo', 125.0000, now(), now())
on conflict (id) do nothing;
