# REPORTE F5 — Automatización y offline: notify-owner, Dexie/outbox, PWA
Commits: 0636c0b (feat) · 6946308 (test) · 92040c7 (chore) · Fecha: 2026-12-25T21:59:55.684Z · Gate local: VERDE · Gate real: VERDE 4/4, entrega Telegram confirmada por Jimmy (2026-12-26T00:34:44Z)

## 1. Hecho
- Edge Function `notify-owner` (Deno): `logica.ts` pura (parsea el webhook INSERT de orders, arma HTML con code/items/totales/tasa/cliente/link al panel, escapa HTML, handler valida `x-webhook-secret`→401/405) + `index.ts` (envía a Telegram con TELEGRAM_BOT_TOKEN, lee pedido y escribe `notify_log` con service key). `verify_jwt=false`.
- Migración 0006 `notify_log` (business_id, order_id, error, created_at) + RLS (miembros leen lo suyo; escritura solo service_role) + grants alineados al resto del esquema. Idempotente.
- `scripts/f5-webhook.sql`: plantilla del Database Webhook (trigger AFTER INSERT en orders → http_request con x-webhook-secret), placeholders para Jimmy (o webhook desde dashboard).
- Offline con Dexie (`src/lib/db.ts`): cache de catálogo por slug con timestamp + carrito persistente + outbox (pendiente/enviado/error). Carrito migrado de localStorage a Dexie (scope F5).
- `src/lib/outbox.ts` + `SincronizadorOutbox`: al montar y al volver la red envía lo encolado; éxito vacía el carrito de ese slug; error (stock) marca `error` y CONSERVA el carrito (D-01). `useOnline` + `OfflineBanner`.
- Catálogo: carga de red y cachea en Dexie; sin red usa el cache (solo si navigator.onLine=false; con red muestra el error real). Checkout offline encola con aviso "se enviará al reconectar".
- PWA: runtimeCaching imágenes CacheFirst (60 entradas, 30 días), `InstallPrompt` (beforeinstallprompt). Manifest/iconos (F0) y QR (F2/F3) ya existían.
- 22 tests nuevos: notify-owner 9, notify_log RLS 4, offline Dexie/outbox 6, offline-ui 3. Carrito y checkout-flow actualizados a Dexie. fake-indexeddb 6.2.9 (devDep) para IndexedDB en jsdom.
- Bundle: inicial 84.39 KB gzip (Dexie 31 KB y supabase 80 KB en chunks lazy; SincronizadorOutbox diferido), total 218.9 KB (<300). 0 secretos.

## 2. Archivos tocados
0636c0b (feat): 15 archivos, +544/−22 → migración 0006, notify-owner/{index,logica}.ts, config.toml, src/lib/{db,outbox,conexion}.ts, src/components/{OfflineBanner,SincronizadorOutbox,InstallPrompt}.tsx, CartProvider, NegocioLayout, Carrito, App, vite.config.
6946308 (test): 9 archivos, +396/−38 → notify-owner.test.ts, notify-log-rls.test.ts, offline.test.tsx, offline-ui.test.tsx, carrito/checkout-flow (Dexie), setup.ts, package.json/lock.
92040c7 (chore): 4 archivos, +173/−4 → scripts/{f5-webhook.sql,f5-real.mjs}, .env.example, README.md.

## 3. Pruebas
Unitarias src 70/70 · backend 74/74 · negativas nuevas 8/8.
- notify-owner: escaparHtml, mensaje HTML completo, parseo webhook (INSERT orders sí, otros no), 405/401, ignorar eventos, camino feliz, sin telegram (omite), fallo Telegram→notify_log, pedido no encontrado→notify_log.
- notify_log RLS: anon no lee, miembro lee lo suyo no lo de B, authenticated no inserta, service_role sí.
- offline: cache catálogo/carrito roundtrip, encolar, procesar éxito vacía carrito, fallo stock conserva carrito (D-01), useOnline.
- offline-ui: banner offline, checkout offline encola y no llama RPC, catálogo sin red usa cache.

## 4. Salida de verify (literal)
FASE F5 · commit 92040c7
OK   typecheck (13836 ms)
OK   lint (10587 ms)
OK   test (12832 ms)
OK   rls (23831 ms)
OK   build (25624 ms)
js gzip: 218.9 KB · secretos: 0
GATE: VERDE

## 4b. Gate real F5 (f5-real.mjs) — 4/4 VERDE, entrega confirmada (2026-12-26T00:34:44Z)
OK   1. notify-owner con secreto incorrecto → 401
OK   2. notify-owner rechaza GET → 405
OK   3. crear pedido dispara el webhook sin registrar fallo en notify_log
OK   4. RLS notify_log: dueño lee lo suyo, anon no lee nada
F5 REAL: 4/4 aserciones
**Historial de verificación (causa raíz hallada y reparada):**
1. Primer gate: 4/4 pero con salvedad — bodega-demo sin telegram_chat_id (la función omitía el envío).
2. Jimmy puso un chat_id, pero el diagnóstico (`scripts/f5-diagnostico.mjs`, llamada directa a la
   función) reveló que el valor era inválido (terminaba en `...Wtg>`, no numérico): Telegram
   respondía `400 Bad Request: chat not found` y notify-owner lo registraba en notify_log. La
   función funcionaba bien; el dato estaba mal.
3. Jimmy corrigió el chat_id a su id numérico real. Llamada directa → `{ok:true}`; re-gate
   f5-real.mjs → 4/4. **Jimmy confirmó que recibieron AMBOS mensajes** ("Diagnostico F5" por
   llamada directa y "Cliente F5" por el webhook automático): función + webhook verificados de
   punta a punta. DoD "Telegram notifica un pedido nuevo" cumplido.
Limpieza de datos de prueba: `scripts/f5-limpieza.sql` (SQL Editor).

## 5. Desviaciones respecto a PROYECTO.md
- notify_log con esquema mínimo (PROYECTO no lo detalla): business_id, order_id, error, created_at.
- notify-owner partida en logica.ts (Node-testeable) + index.ts (Deno), igual que sync-rates (D-02).
- Carrito migrado de localStorage (F2) a Dexie (F5 lo pide explícitamente); tests actualizados.
- El fallback offline del catálogo solo aplica con navigator.onLine=false; con red se muestra el error real (no enmascara un 404).
- Insert en notify_log y lectura del pedido vía REST con service key (sin supabase-js en Deno).
- Gate real de F5: VERDE 4/4 con entrega confirmada. Causa raíz de los fallos iniciales: telegram_chat_id primero ausente y luego inválido (no numérico → "chat not found"); diagnosticado con llamada directa a la función y reparado por Jimmy. Ambos mensajes (directo + webhook) recibidos.

## 6. Riesgos y deuda técnica
- Gate real F5 VERDE con entrega Telegram confirmada (ambos mensajes recibidos). Datos de prueba pendientes de limpiar con scripts/f5-limpieza.sql (SQL Editor de Jimmy).
- El webhook es asíncrono: notify-owner puede fallar y reintentar; notify_log registra fallos. Sin cola de reintentos propia (depende del webhook de Supabase).
- Dexie añade 31 KB gzip (lazy); el bundle total sube a 218.9 KB, dentro de presupuesto pero con menos margen.
- fake-indexeddb es devDep de test (no llega al bundle). Persisten 4 vulns moderadas build-time de F0.

## 7. Decisiones que necesito del supervisor
1. ¿Conforme con el esquema mínimo de notify_log y la función partida logica+index (patrón D-02)? Sí/No
2. ¿Conforme con migrar el carrito a Dexie en F5 (lo pide el spec) y el fallback offline solo sin red? Sí/No

## 8. Próxima fase: F6 Cierre (alcance propuesto)
- Hardening: cabeceras CSP en _headers (Cloudflare Pages), límites y mensajes de error.
- Pruebas manuales dual-rol (dueño A/B, cliente), guía de despliegue reproducible (Cloudflare Pages + Supabase).
- Guion de demo de 3 minutos y CHECKLIST.md de entrega completo (Definition of Done).

## 9. Bloque JSON
{"fase":"F5","commit":"92040c7","gate":"verde","typecheck":"ok","lint":"ok","tests":"70/70","rls":"74/74","negativas":"8/8","js_gzip_kb":218.9,"secretos":0,"stock_policy":"A-prima-validar-sin-descontar","motor_tests":"C-pglite-0.6.4-pineado+smoke-real-por-gate","smoke_real":"f2-6/6; f3-10/10; f4-4/4; f5-4/4-entrega-telegram-confirmada","desvios":["notify_log esquema minimo","funcion partida logica+index","carrito migrado a Dexie","fallback offline solo sin red"],"riesgos":["bundle total 218.9 KB"],"bloqueos":[],"preguntas":["¿notify_log minimo y logica+index OK?","¿carrito Dexie y fallback offline OK?"]}
