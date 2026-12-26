# PROYECTO.md — catalogo-ve (MVP multi-tenant)

## Objetivo
PWA multi-tenant donde cada negocio publica su catálogo con precios en USD, muestra el
equivalente en Bs a la tasa del día, y el cliente envía el pedido por WhatsApp (wa.me).
El dueño gestiona todo desde un panel y recibe cada pedido por Telegram.

## Contexto de país (Venezuela) — requisitos funcionales derivados
- Brecha entre tasa oficial y paralelo: el negocio elige cuál usar y se muestra SIEMPRE
  la fuente + fecha/hora de la tasa en pantalla y en el mensaje de pedido.
- Cada pedido CONGELA la tasa usada (valor, fuente, fecha). Nunca se recalcula después.
- Métodos de pago declarativos (sin pasarela): pago_movil, efectivo_usd, zelle, usdt, zinli.
- Conectividad/datos limitados: offline-first, imágenes livianas, funciona en 3G.

## Rutas
- `/`                     landing simple + lista de negocios demo
- `/b/:slug`              catálogo público (cliente)
- `/b/:slug/carrito`      carrito y checkout
- `/b/:slug/pedido/:code` estado del pedido (acceso con code + últimos 4 del teléfono)
- `/b/:slug/admin`        panel del dueño (requiere login)
- `/login`                acceso del dueño (email + password, Supabase Auth)

## Modelo de datos (Postgres, todas con RLS)
businesses(id uuid pk, slug text unique, name, whatsapp_phone text  -- formato 584141234567
  , telegram_chat_id text null, rate_source text check in ('oficial','paralelo','manual'),
  rate_manual numeric(14,4) null, theme_color text, logo_path text, is_active bool default true,
  created_at)
profiles(id uuid pk ref auth.users on delete cascade, full_name, created_at)
memberships(business_id ref businesses, user_id ref auth.users, role text check in ('owner','staff'),
  primary key(business_id, user_id))
categories(id, business_id, name, sort)
products(id, business_id, category_id null, name, description, price_usd numeric(10,2) check > 0,
  image_path, unit text default 'unidad', stock int null, is_active bool default true, sort,
  created_at, updated_at)
rates(id, source text check in ('oficial','paralelo'), value numeric(14,4),
  source_updated_at timestamptz, fetched_at timestamptz default now(),
  unique(source, fetched_at))   -- tabla GLOBAL, compartida por todos los tenants
orders(id, business_id, code text unique, customer_name, customer_phone, customer_note,
  delivery_type text check in ('pickup','delivery'), address text null,
  total_usd numeric(10,2), rate_value numeric(14,4), rate_source text, rate_fetched_at timestamptz,
  total_bs numeric(14,2), status text default 'nuevo'
    check in ('nuevo','confirmado','pagado','entregado','cancelado'),
  payment_method text null, payment_reference text null, paid_at timestamptz null, created_at)
order_items(id, order_id, product_id null, name_snapshot, price_usd_snapshot numeric(10,2),
  qty int check > 0, subtotal_usd numeric(10,2))

Índices: products(business_id, is_active), orders(business_id, created_at desc),
orders(business_id, status), UNIQUE PARCIAL orders(business_id, payment_reference)
WHERE payment_reference IS NOT NULL  -- anti-fraude: evita referencias repetidas

## Reglas de seguridad (RLS) — implementar y PROBAR
- Lectura pública (anon): businesses y products/categories SOLO donde is_active = true.
- anon NO puede leer orders ni order_items ni memberships ni profiles.
- Escritura de catálogo y lectura/edición de pedidos: solo usuarios con membership del
  mismo business_id (helper SQL `is_member(business_id)` SECURITY DEFINER STABLE).
- Creación de pedidos: SOLO vía RPC, nunca INSERT directo desde el cliente.
- Storage bucket `product-images`: lectura pública; escritura/borrado solo miembros, y
  solo dentro de la carpeta `{business_id}/...`.

## RPC obligatoria (el corazón de la seguridad)
`public.create_order(p_slug text, p_payload jsonb) returns jsonb`
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
1. Busca el negocio por slug (is_active). Si no existe → excepción.
2. Valida payload con checks SQL: nombre (2..80), teléfono (patrón VE), items 1..30,
   qty 1..99, delivery_type, address obligatorio si delivery.
3. Anti-spam: máximo 5 pedidos por mismo teléfono+negocio en 60 min → excepción.
4. Recalcula precios desde la tabla products (IGNORA cualquier precio del cliente).
5. Obtiene la tasa: rate_manual si rate_source='manual'; si no, la última de `rates`
   para la fuente elegida. Si tiene más de 24 h → devuelve flag `rate_stale: true`.
6. total_bs = round(total_usd * rate_value, 2). Inserta order + order_items en transacción.
7. code = prefijo del slug + '-' + 6 caracteres base32 aleatorios (reintenta si colisiona).
8. Devuelve: { code, total_usd, total_bs, rate_value, rate_source, rate_fetched_at,
   rate_stale, whatsapp_url }  -- whatsapp_url armado en servidor con wa.me + mensaje
`public.get_order_status(p_code text, p_phone_last4 text) returns jsonb` (solo estado y
totales, sin datos de otros clientes).

## Mensaje de WhatsApp (formato exacto, encodeado con encodeURIComponent)
Pedido {code} — {negocio}
{cant} x {producto} — ${subtotal}
...
Total: ${total_usd}  |  Bs {total_bs}
Tasa: {rate_source} Bs {rate_value} ({fecha y hora})
Entrega: {pickup|delivery} {dirección}
Nombre: {nombre} · Tel: {telefono}
Nota: {nota}

## Integraciones (únicas 3 APIs externas permitidas)
1. Tasas: GET https://ve.dolarapi.com/v1/dolares  → array con { fuente: 'oficial' |
   'paralelo', promedio, fechaActualizacion }. Sin API key. Se consume SOLO desde la
   Edge Function, nunca desde el navegador.
2. Telegram: POST https://api.telegram.org/bot<TOKEN>/sendMessage
   body { chat_id, text, parse_mode:'HTML', disable_web_page_preview:true }.
3. WhatsApp: solo enlace wa.me (no es una llamada HTTP).

## Edge Functions (Deno)
- `sync-rates`: valida header `x-cron-secret` contra CRON_SECRET; hace fetch a DolarAPI;
  upsert en rates (oficial y paralelo); responde { ok, guardadas, errores }.
  verify_jwt = false (se autentica con el secreto propio, NO con la service key).
- `notify-owner`: valida header `x-webhook-secret`; recibe el INSERT de orders vía
  Database Webhook; envía mensaje HTML al telegram_chat_id del negocio con code, items,
  totales USD/Bs, tasa, cliente y link al panel. Registra fallos en tabla `notify_log`.

## Programación de la tasa (pg_cron + pg_net, patrón oficial de Supabase)
Habilitar extensiones pg_cron y pg_net, y ejecutar:
select vault.create_secret('https://TU-REF.supabase.co', 'project_url');
select vault.create_secret('UN_SECRETO_LARGO_ALEATORIO', 'cron_secret');
select cron.schedule('sync-rates-6h', '0 */6 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url')
           || '/functions/v1/sync-rates',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
               (select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    body := '{}'::jsonb);
$$);
Nota: cada 6 h mantiene viva la base (el plan Free pausa tras 7 días sin actividad).
NUNCA guardar la service_role key en Vault para este cron; usar el secreto propio.

## PWA / offline
- vite-plugin-pwa: precache del shell; imágenes CacheFirst (máx 60 entradas, 30 días).
- Dexie: cache de catálogo por slug (con timestamp) + carrito persistente + `outbox`.
- Sin conexión: se navega el catálogo cacheado, el carrito funciona y el checkout se
  encola en outbox con aviso "se enviará al reconectar"; al volver la red, se envía solo.
- Banner visible cuando la tasa tiene > 24 h o cuando estás offline.
- Instalable (manifest + iconos 192/512), tema con el color del negocio.

## Panel del dueño
Login email/password · CRUD productos (compresión a WebP < 200 KB en el navegador antes
de subir) · categorías · lista de pedidos con filtros y cambio de estado · marcar pagado
exigiendo método + referencia (la referencia repetida debe fallar con mensaje claro) ·
selector de fuente de tasa + tasa manual · ajustes (whatsapp, telegram_chat_id, color) ·
link del catálogo + QR · exportar pedidos a CSV.

## Variables de entorno
Front:  VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_APP_NAME
Functions: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET, TELEGRAM_BOT_TOKEN,
           WEBHOOK_SECRET
Crear `.env.example` con los nombres y valores vacíos.

## FASES (detente y repórtame al final de cada una)
F0 Andamiaje: Vite+TS+Tailwind+Router+PWA base, estructura de carpetas, .env.example,
   .gitignore, README, vitest configurado, primer commit. Sin lógica de negocio aún.
F1 Datos: migraciones SQL completas + RLS + helper is_member + RPCs create_order y
   get_order_status + seed (2 negocios demo con 8 productos cada uno) + tests SQL que
   demuestren que un usuario del negocio A NO puede leer ni escribir datos del negocio B.
F2 Cliente: catálogo por slug, carrito, checkout con validación zod, pantalla de
   confirmación con botón wa.me + copiar mensaje + link/QR de seguimiento.
F3 Dueño: auth, panel, CRUD de productos con Storage y políticas, pedidos y estados.
F4 Tasas: Edge Function sync-rates + cron SQL + selector de fuente + tasa manual +
   banner de tasa vieja + tests de redondeo y congelamiento de tasa.
F5 Automatización y offline: notify-owner + Database Webhook + Dexie/outbox + PWA
   instalable + QR.
F6 Cierre: hardening (cabeceras CSP en _headers, límites, mensajes de error), pruebas
   manuales dual-rol, guía de despliegue en Cloudflare Pages y Supabase, guion de demo
   de 3 minutos y CHECKLIST.md de entrega.

## Criterios de aceptación (Definition of Done)
[ ] `npm run build` y `npm run test` en verde; bundle inicial < 250 KB gzip.
[ ] Un pedido guarda tasa, fuente y fecha; el total en Bs no cambia después.
[ ] El servidor ignora precios manipulados desde el cliente (test que lo demuestre).
[ ] Tests RLS cross-tenant en verde; anon no puede leer pedidos.
[ ] Referencia de pago duplicada en el mismo negocio → error controlado.
[ ] Catálogo navegable sin conexión; pedido encolado se envía al reconectar.
[ ] wa.me abre el chat del negocio con el mensaje completo y bien encodeado.
[ ] Telegram notifica al dueño en < 10 s tras crear el pedido.
[ ] Cero secretos en el repo; `.env.example` presente.
[ ] README con pasos de despliegue reproducibles y CHECKLIST.md de entrega.