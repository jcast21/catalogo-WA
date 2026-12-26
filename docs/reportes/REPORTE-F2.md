# REPORTE F2 — Cliente: catálogo, carrito, checkout y confirmación
Commits: 0a18f4b (feat) + c7de718 (test) · Fecha: 2026-12-25T18:37:34.178Z · Gate: VERDE

> Actualización 2026-12-25: las preguntas de §7 quedaron resueltas por D-01…D-04 (docs/DECISIONES.md)
> y el smoke real de F2 se ejecutó 6/6 (REPORTE-ENMIENDA-D01-D04.md, §4b). El texto original se conserva como registro histórico.

## 1. Hecho
- Catálogo público `/b/:slug`: negocio + categorías + productos activos desde la DB, precios USD y Bs a la tasa vigente; fuente + fecha/hora de tasa SIEMPRE visibles (America/Caracas) y banner si >24 h.
- Carrito por slug con CartContext + localStorage (reconcilia precio/nombre con el catálogo al montar, descarta inexistentes, qty 1..99, máx 30 items con aviso). Dexie llega en F5 según spec.
- Checkout con validación zod (nombre 2..80, teléfono VE, delivery exige dirección, items 1..30, qty 1..99) → RPC `create_order` vía supabase-js; el payload NUNCA incluye precios (test lo demuestra).
- Confirmación: code, totales del servidor, tasa congelada (+ aviso stale), botón wa.me con la URL del servidor, copiar mensaje (fallback textarea sin clipboard), link + QR de seguimiento (qrcode, import dinámico).
- `/b/:slug/pedido/:code`: últimos 4 del teléfono → RPC `get_order_status`; estado y totales sin datos de otros clientes; errores controlados.
- Landing `/` con lista de negocios activos; rutas lazy (React.lazy + Suspense); cliente Supabase perezoso con error visible si falta `.env`; formato es-VE (24 h, coma decimal); a11y: labels, fieldset/legend, aria-invalid, role=alert/status, foco visible.
- 36 tests unitarios (27 nuevos + smoke reescrito) y 40/40 RLS de regresión; chunk inicial 83.28 KB gzip, total JS 178 KB (<300).
- Errores corregidos dentro del límite de 2 intentos: regla hooks v7 set-state-in-effect, narrowing TS, `z.uuid()` de zod v4 rechazaba UUIDs del seed (→ regex espejo del servidor), fecha es-VE de ICU (→ componentes explícitos 24 h), timeouts del primer test lazy (asyncUtilTimeout 5000 + pool vmThreads).

## 2. Archivos tocados
`git diff --stat HEAD~1` (c7de718, test): 10 archivos, +532/−17 → src/test/×8 (fixtures, formato, checkout-schema, carrito, catalogo-page, checkout-flow, pedido-page, smoke, setup) y vite.config.ts (pool vmThreads).
Commit 0a18f4b (feat): 16 archivos, +967/−28 → src/app/×2, src/components/×2, src/features/×6, src/pages/×5, src/lib/formato.ts.

## 3. Pruebas
Unitarias 36/36 · RLS+RPC+idempotencia 40/40 (regresión F1) · negativas unitarias 14/14.
- schema zod: rechaza nombre/teléfono/delivery-sin-dirección/items/qty (5); acepta pickup y delivery+58.
- carrito: agrega/acumula, tope 99, quita/vacía, persistencia, reconciliación, aviso 30 items.
- páginas (api mockeada): catálogo con USD/Bs y tasa+fecha, banner stale, contador carrito, error visible; checkout envía payload sin precios, confirmación wa.me+QR-link, copiar fallback, errores zod y del servidor; estado con últimos 4 (correcto/incorrecto/formato); landing y 404.

## 4. Salida de verify (literal)
FASE F2 · commit c7de718
OK   typecheck (32122 ms)
OK   lint (4762 ms)
OK   test (8327 ms)
OK   rls (11623 ms)
OK   build (26794 ms)
js gzip: 178 KB · secretos: 0
GATE: VERDE

## 5. Desviaciones respecto a PROYECTO.md
- Carrito con localStorage en F2; Dexie/outbox/offline llegan en F5 (así lo define el spec).
- Validación UUID del cliente con regex espejo del servidor: `z.uuid()` de zod v4 solo acepta versiones RFC y rechazaba los UUIDs del seed.
- Fecha/hora con componentes explícitos (24 h, año 4 dígitos): el `dateStyle:'short'` de ICU es-VE daba año de 2 dígitos y 12 h.
- `stock` informativo: el cliente deshabilita "Agotado" (stock 0); el servidor no lo valida (decisión F1 pendiente).
- Verificación contra backend real PENDIENTE: Jimmy eligió crear el proyecto Supabase Free ahora; `.env` aún no existe en el repo. Smoke REST/RPC se correrá al confirmarlo.
- Sin cambios de migraciones ni de políticas RLS en F2.

## 6. Riesgos y deuda técnica
- PostgREST/GoTrue aún sin ejercitar (riesgo heredado de F1): se cierra con el smoke real cuando exista `.env`.
- QR no se genera en jsdom (sin canvas); en navegador real sí. Fallback: link de seguimiento siempre visible.
- Chunk supabase 79.85 KB gzip se carga en la primera visita a un negocio (ruta inicial ~165 KB, dentro de presupuesto).
- Sin navegador automatizado: consola verificada vía jsdom (0 errores); recorrido manual pendiente con el proyecto real.
- Persisten 4 vulns moderadas build-time de F0 (workbox/glob, vigiladas).

## 7. Decisiones que necesito del supervisor
1. ¿Completar setup Supabase Free + `.env` para el smoke real de F2 (RPC vía PostgREST y anon sin leer orders)? Sí/No
2. Pendiente de F1: ¿`stock` informativo o se valida/descuenta en `create_order`? Sí/No
3. Pendiente de F1: ¿PGlite como motor permanente de tests RLS? Sí/No

## 8. Próxima fase: F3 Dueño (alcance propuesto)
- Auth email/password (Supabase Auth) + `/login` y panel `/b/:slug/admin` protegido por membership.
- CRUD de productos/categorías con compresión WebP <200 KB en el navegador, bucket `product-images` y políticas por carpeta `{business_id}/`.
- Pedidos: filtros, cambio de estado, marcar pagado (método + referencia única con error claro), ajustes de tasa/negocio y link+QR del catálogo.

## 9. Bloque JSON
{"fase":"F2","commit":"c7de718","gate":"verde","typecheck":"ok","lint":"ok","tests":"36/36","rls":"40/40","negativas":"14/14","js_gzip_kb":178,"secretos":0,"desvios":["carrito localStorage hasta F5","uuid regex espejo del servidor","fecha 24h explícita","smoke real pendiente de .env"],"riesgos":["PostgREST/GoTrue sin ejercitar hasta .env","QR sin canvas en jsdom"],"bloqueos":[],"preguntas":["¿setup Supabase + smoke real?","¿stock informativo?","¿PGlite permanente?"]}
