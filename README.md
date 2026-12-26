# catalogo-ve

PWA multi-tenant donde cada negocio publica su catálogo con precios en USD, muestra el
equivalente en Bs a la tasa del día, y el cliente envía el pedido por WhatsApp (`wa.me`).
El dueño gestiona todo desde un panel y recibe cada pedido por Telegram.

Especificación completa: `PROYECTO.md` · Reglas de trabajo: `QWEN.md` · Protocolo de fases: `SUPERVISION.md`.

## Stack

Vite + React + TypeScript · TailwindCSS v4 · React Router · @supabase/supabase-js v2 ·
zod · Dexie · vite-plugin-pwa (Workbox) · vitest + Testing Library · qrcode.
Edge Functions en Deno (Supabase). Solo servicios con plan gratuito permanente y sin tarjeta.

## Requisitos

- Node.js >= 22 (probado con Node 26)
- npm >= 10
- Tests RLS/RPC: PGlite embebido (Postgres WASM, pineado 0.6.4) — **sin Docker** (D-02).
- Proyecto Supabase Free real: necesario para el smoke de gate (D-03) y desde F3 (GoTrue/Storage reales).

## Puesta en marcha

```powershell
npm install
Copy-Item .env.example .env   # completar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev
```

`.env` nunca se versiona. Los secretos de Edge Functions se configuran con `supabase secrets set`.

## Scripts

| Script              | Acción                                            |
| ------------------- | ------------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo Vite                         |
| `npm run build`     | Typecheck + build de producción (`dist/`)           |
| `npm run preview`   | Sirve el build de producción                        |
| `npm run typecheck` | `tsc -b` (proyectos app y node)                     |
| `npm run lint`      | ESLint con `--max-warnings 0`                       |
| `npm run test`      | vitest (unitarias y de humo, jsdom)                 |
| `npm run test:watch`| vitest en modo watch                                |
| `npm run test:rls`  | vitest con `vitest.rls.config.ts` (`supabase/tests/`) |

Gate de fase: `node scripts/verify.mjs F#` (typecheck, lint, tests, RLS, build,
gzip < 300 KB y escaneo de secretos) **+ smoke real obligatorio** (D-02):
`node scripts/smoke-real.mjs` contra el proyecto Free (6 aserciones, incluida la forma
real de los JSON y códigos PostgREST). Requiere `.env` y `scripts/smoke-setup.sql`
ejecutado en el SQL Editor; limpieza con `scripts/smoke-limpieza.sql`.
Reportes en `docs/reportes/`, logs en `docs/logs/`, decisiones en `docs/DECISIONES.md`.

## Estructura

```
src/
  app/        App y router (rutas de PROYECTO.md)
  components/ UI compartida (F2+)
  features/   Lógica por dominio: catalogo, carrito, pedido, admin (F2/F3)
  lib/        env (validación zod) y cliente Supabase
  pages/      Páginas por ruta (cliente F2 + login y panel del dueño F3)
  test/       Setup, fixtures y tests unitarios/de páginas/paneles
supabase/
  migrations/ SQL idempotente y versionado (F1; D-01 en 0004; storage en 0005)
  functions/  sync-rates (F4), notify-owner (F5)
  tests/      Arnés PGlite + suites RLS cross-tenant, RPC, storage e idempotencia
scripts/      verify.mjs (gate), smoke-real.mjs, f3-real.mjs + setup/limpieza SQL, generar-iconos.mjs
docs/         DECISIONES.md, reportes/ y logs/ del protocolo de supervisión
```

## Estado por fases

- **F0 ✔** andamiaje · **F1 ✔** datos/RLS/RPCs/seed · **F2 ✔** cliente (catálogo, carrito,
  checkout zod, confirmación wa.me + QR, estado del pedido) + smoke real 6/6.
- **Enmienda D-01…D-04 ✔** (2026-12-25): stock validado sin descuento, PGlite permanente
  pineado, smoke real por gate, hardening ratificado. Ver `docs/DECISIONES.md`.
- **F3 ✔** dueño: auth, panel, CRUD con Storage, pedidos y estados. Gate real
  (GoTrue/Storage, `scripts/f3-real.mjs`) **10/10** verificado en vivo.
- **F4 ✔** tasas: Edge Function `sync-rates` + cron SQL + tests de redondeo y
  congelamiento. Gate real (`scripts/f4-real.mjs`) **4/4** verificado en vivo.
- **F5 ✔ (local)** automatización/offline: `notify-owner` + webhook, Dexie/outbox, PWA
  instalable + cache de imágenes, banner offline. Gate real (`scripts/f5-real.mjs`)
  pendiente del deploy + webhook + bot de Telegram.
- Siguiente: **F6 cierre** (hardening CSP, pruebas dual-rol, guía de despliegue, demo, CHECKLIST).

## Panel del dueño (F3)

- `/login`: email + contraseña (Supabase Auth). `/b/:slug/admin`: panel protegido por
  sesión + membership del negocio (pedidos, productos, categorías, ajustes).
- Pedidos: filtros por estado y búsqueda, cambio de estado, marcar pagado exigiendo
  método + referencia (la referencia repetida en el negocio falla con mensaje claro),
  exportar CSV.
- Productos: CRUD con imagen comprimida a **WebP <200 KB en el navegador** antes de subir
  al bucket `product-images` (carpeta `{business_id}/`, políticas por membership).
- Ajustes: whatsapp, telegram_chat_id, color, fuente de tasa (oficial/paralelo/manual) +
  tasa manual, link del catálogo + QR.

### Setup de dueños demo (verificación real F3)

1. Aplicar la migración `supabase/migrations/20261225000005_storage.sql` en el SQL Editor.
2. Dashboard → Authentication → Users → Add user (con **Auto Confirm User**):
   `owner-a@catalogo-ve.demo` y `owner-b@catalogo-ve.demo` con contraseñas propias.
3. Ejecutar `scripts/f3-setup.sql` en el SQL Editor (profiles + memberships por email).
4. Completar en `.env`: `F3_OWNER_A_EMAIL/PASSWORD` y `F3_OWNER_B_EMAIL/PASSWORD`.
5. `node scripts/f3-real.mjs` (10 aserciones: GoTrue, RLS con JWT, Storage real,
   referencia duplicada 409/23505). Limpieza: `scripts/f3-limpieza.sql`.

## Tasas (F4)

- Edge Function `sync-rates` (Deno, `supabase/functions/sync-rates/`): valida el header
  `x-cron-secret` contra `CRON_SECRET` (401 si no coincide), hace fetch a
  `https://ve.dolarapi.com/v1/dolares`, filtra oficial/paralelo y guarda en `rates` con la
  service key (solo dentro de la función). Responde `{ ok, guardadas, errores }`.
  `verify_jwt = false` (se autentica con el secreto propio, no con la service key).
- La lógica vive en `logica.ts` (pura, testeable en Node/vitest); `index.ts` es el entry
  Deno que inyecta fetch e insert reales. Tests: `supabase/tests/sync-rates.test.ts`.
- Cron cada 6 h (`scripts/f4-cron.sql`, plantilla idempotente con pg_cron + pg_net + Vault).
  El banner de tasa vieja (>24 h) y el selector de fuente + tasa manual ya existen (F2/F3).
- Tests de redondeo (2 decimales, half-up) y congelamiento de tasa:
  `supabase/tests/tasas-redondeo.test.ts`.

### Deploy y gate real F4 (dashboard, sin CLI)

1. Dashboard → Edge Functions → crear función `sync-rates`; subir `index.ts` y `logica.ts`;
   desactivar **Verify JWT**.
2. Edge Functions → Secrets: setear **solo `CRON_SECRET`** (un string largo aleatorio que
   tú generas, p. ej. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
   `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` **no** se setean: Supabase los inyecta
   automáticamente en toda Edge Function (junto con `SUPABASE_ANON_KEY` y `SUPABASE_DB_URL`).
3. SQL Editor → ejecutar `scripts/f4-cron.sql` reemplazando los placeholders
   (`https://TU-REF.supabase.co` y el secreto, que debe ser el mismo `CRON_SECRET`).
4. En `.env` local poner `CRON_SECRET` (el mismo valor). Nunca en el chat.
5. `node scripts/f4-real.mjs` (4 aserciones: sync ok con secreto, 401 sin él, 405 GET,
   tasas frescas legibles por anon). El cron `sync-rates-6h` queda programado.

## Automatización y offline (F5)

- Edge Function `notify-owner` (Deno): valida `x-webhook-secret` (401 si no coincide),
  recibe el INSERT de `orders` vía Database Webhook, arma el mensaje HTML (code, items,
  totales USD/Bs, tasa, cliente, link al panel) y lo envía al `telegram_chat_id` del negocio
  con `TELEGRAM_BOT_TOKEN`. Registra fallos en `notify_log` (migración 0006, RLS miembros).
- Offline con Dexie (`src/lib/db.ts`): cache de catálogo por slug con timestamp, carrito
  persistente y `outbox`. Sin red se navega el catálogo guardado, el carrito funciona y el
  checkout se encola con aviso "se enviará al reconectar"; al volver la red se envía solo
  (`SincronizadorOutbox`). Pedido rechazado por stock → estado `error` sin perder carrito (D-01).
- Banner visible offline (`OfflineBanner`) y de tasa >24 h (F2). PWA instalable: manifest +
  iconos (F0), prompt de instalación (`InstallPrompt`), imágenes CacheFirst (60 entradas,
  30 días). QR de seguimiento (F2) y del catálogo (F3) ya existen.
- Tests: `notify-owner.test.ts`, `notify-log-rls.test.ts`, `offline.test.tsx` (Dexie/outbox
  con fake-indexeddb), `offline-ui.test.tsx` (banner, checkout encolado, catálogo desde cache).

### Deploy y gate real F5 (dashboard, sin CLI)

1. Crear el bot con **@BotFather** (`/newbot`) → copiar el token. Obtener tu `chat_id`
   (p. ej. hablando con el bot y usando `getUpdates`, o un bot de id).
2. SQL Editor → aplicar `supabase/migrations/20261225000006_notify_log.sql`.
3. Dashboard → Edge Functions → crear `notify-owner`; subir `index.ts` y `logica.ts`;
   desactivar **Verify JWT**. Secrets: `TELEGRAM_BOT_TOKEN`, `WEBHOOK_SECRET` (generado tú),
   y opcional `APP_URL` (URL del front para el link al panel).
4. SQL Editor → ejecutar `scripts/f5-webhook.sql` con los placeholders reemplazados
   (URL del proyecto y el mismo `WEBHOOK_SECRET`). O crear el webhook desde Database → Webhooks.
5. En el panel del negocio (Ajustes) poner `telegram_chat_id` = tu chat id. En `.env` local
   poner `WEBHOOK_SECRET` (mismo valor). Nunca en el chat.
6. `node scripts/f5-real.mjs` (4 aserciones: 401 secreto malo, 405 GET, pedido dispara el
   webhook sin fallo en notify_log, RLS notify_log). **Confirmar manualmente** que el mensaje
   llegó al Telegram del negocio. Limpieza: borrar el pedido de prueba desde el SQL Editor.

## Política de stock (D-01)

`create_order` **valida** el stock pero **no lo descuenta ni reserva**:
`NULL` = sin validar · `0` = excepción "agotado: {producto}" · `N>0` = excepción
"solo quedan N de {producto}" si la cantidad supera N. El cliente re-chequea el stock
al entrar al carrito y bloquea el envío con avisos por producto.

**Limitación aceptada:** puede haber carrera por la última unidad (dos pedidos
simultáneos exceden el stock real); el dueño confirma disponibilidad al contactar por
WhatsApp. El descuento transaccional (opción B) está en el backlog post-MVP.
En F5, un pedido del outbox rechazado por stock pasa a estado `error` sin perder el carrito.

## Seguridad (resumen)

- Precios y totales se calculan siempre en el servidor (RPC `create_order`); el cliente nunca envía precios.
- Stock validado en el servidor sin descuento ni reserva (D-01); ver limitación arriba.
- RLS en todas las tablas; `service_role` solo dentro de Edge Functions.
- WhatsApp únicamente como enlace `https://wa.me/<numero>?text=<mensaje encodeado>`.
- Cero secretos en el repo: solo `.env.example` con nombres vacíos.
