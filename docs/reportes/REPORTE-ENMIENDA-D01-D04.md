# REPORTE ENMIENDA — Decisiones D-01…D-04 ratificadas
Commits: ddabd70 (feat) · b2c7f49 (test) · 75298aa (chore) · Fecha: 2026-12-25T19:01:32.496Z · Gate: VERDE

## 1. Hecho
- **D-01 (A′)**: `create_order` valida stock SIN descontar ni reservar — `NULL` no valida, `0` → "agotado: {producto}", `N>0` y `qty>N` → "solo quedan N de {producto}". 1 condición en la RPC + nombre del producto en el error (mapeo por producto). Re-chequeo al entrar al carrito con avisos por producto y envío bloqueado. Prohibido descontar/reservar/reponer: respetado (test verifica que el stock queda intacto tras pedir).
- **D-02 (C)**: PGlite pineado exacto `0.6.4` (sin caret). Stub auth confirmado test-only en `supabase/tests/helpers/db.ts`, fuera de migraciones. Smoke real obligatorio por gate (6 aserciones, forma JSON real + códigos PostgREST). F3 contra GoTrue/Storage reales: registrado.
- **D-03**: `scripts/smoke-real.mjs` (slug `smoke-test`, solo anon key, no imprime secretos) + `smoke-setup.sql` + `smoke-limpieza.sql`. Limpieza por SQL Editor (anon no borra; service_role prohibido fuera de Edge Functions). Ejecutado el 2026-12-25 tras el "listo" de Jimmy: **6/6** (ver §4b).
- **D-04**: hardening verificado con evidencia (ver §3).
- `docs/DECISIONES.md` creado con D-01…D-04. Limitación de stock (carrera por la última unidad) documentada en README y CHECKLIST. Nota F5 (outbox rechazado por stock → error sin perder carrito) en DECISIONES y CHECKLIST.
- 5 tests nuevos (3 RPC stock + 2 re-chequeo cliente). No existía test que afirmara lo contrario (grep en supabase/tests y src/test): se añadieron, no hubo que invertir.

## 2. Archivos tocados
ddabd70 (feat): 4 archivos, +76/−13 → migración 0003, src/pages/Carrito.tsx, README.md, CHECKLIST.md (nuevo).
b2c7f49 (test): 4 archivos, +76/−2 → rpc-create-order.test.ts, checkout-flow.test.tsx, package.json, package-lock.json.
75298aa (chore): 4 archivos, +191 → smoke-real.mjs, smoke-setup.sql, smoke-limpieza.sql, docs/DECISIONES.md.

## 3. Pruebas y verificación D-04
Unitarias 38/38 · RLS+RPC+idempotencia 43/43 · negativas nuevas 4/4 (agotado, solo-quedan-N, y 2 de re-chequeo cliente).
- RPC stock: NULL no valida (pide 5), stock 0 → "agotado: Harina PAN 1 kg", stock 3 y qty 4 → "solo quedan 3 de Harina PAN 1 kg", qty 3 pide OK y stock sigue en 3 (sin descuento).
- D-04 evidencia (migración 0002/0003): anon recibe `grant select,insert,update,delete on all tables` (0002:131) PERO orders solo tiene políticas SELECT/UPDATE de miembros (0002:110/115), sin INSERT/DELETE → RLS niega escritura y lectura de anon (probado en cross-tenant). `search_path = public` en is_member (0002:11), url_encode/create_order/get_order_status (0003:11/39/243). EXECUTE: revoke from public + grant explícito a anon/authenticated/service_role en create_order/get_order_status (0003:268-273); url_encode solo authenticated/service_role. Normalización de teléfono a 58 (0003:102) ANTES del anti-spam (0003:110).

## 4. Salida de verify (literal)
FASE D01-D04 · commit 75298aa
OK   typecheck (6619 ms)
OK   lint (5769 ms)
OK   test (13003 ms)
OK   rls (12347 ms)
OK   build (69273 ms)
js gzip: 178.2 KB · secretos: 0
GATE: VERDE

## 4b. Smoke real (D-03) — 2026-12-25T19:36:04Z · 6/6
OK   1. anon lee el negocio smoke (RLS pública)
OK   2. create_order: forma JSON real, totales del servidor, ignora precios
OK   3. anon NO lee orders (RLS)
OK   4. payload inválido → 400 con código PostgREST P0001
OK   5. get_order_status: last4 correcto → estado; incorrecto → P0001
OK   6. stock (D-01): qty>stock → "solo quedan N"; stock 0 → "agotado"
SMOKE REAL: 6/6 aserciones
Confirma en vivo la forma real de los JSON (numeric→number, fechas ISO, boolean) y los códigos
de error de PostgREST (P0001); cierra el riesgo de F1 sobre PostgREST/RLS. Pre-chequeo adicional:
anon ve 0 filas en orders/order_items/memberships/profiles y 16 productos/4 categorías públicos.
Pendiente: limpieza del negocio smoke-test con scripts/smoke-limpieza.sql (SQL Editor de Jimmy).

## 5. Desviaciones respecto a PROYECTO.md
- ~~Migración 0003 editada in situ~~ → RESUELTO (2026-12-25, decisión "0004"): la condición de stock se extrajo a `20261225000004_stock.sql` y 0003 quedó restaurada a su versión F1. Cadena 0001→0005 idempotente, 49/49 tests.
- Stock pasa de informativo (F2) a validado-sin-descuento (D-01 A′); el descuento transaccional (B) queda al backlog.
- Smoke real usa SQL Editor para setup/limpieza en vez de service_role (regla 7 QWEN.md).

## 6. Riesgos y deuda técnica
- Carrera por la última unidad (D-01 aceptada): dos pedidos simultáneos pueden exceder stock; el dueño confirma por WhatsApp.
- Smoke real 6/6 (2026-12-25): forma JSON y códigos PostgREST confirmados en vivo. Pendiente solo la limpieza del negocio smoke-test (SQL Editor de Jimmy).
- F5 debe manejar outbox rechazado por stock → error sin perder carrito (nota D-01).
- Persisten 4 vulns moderadas build-time de F0 (workbox/glob).

## 7. Decisiones que necesito del supervisor
1. ~~¿0003 in situ o 0004?~~ → RESUELTA: "0004" (Jimmy, 2026-12-25). Extraída a `…0004_stock.sql`; 0003 restaurada.
2. (Ninguna otra: D-01…D-04 ya ratificadas.)

## 8. Próxima fase: F3 Dueño (alcance propuesto)
- Auth email/password contra GoTrue real + panel protegido por membership.
- CRUD productos/categorías con WebP <200 KB y bucket `product-images` con políticas por carpeta `{business_id}/` (Storage real).
- Pedidos: filtros, estados, marcar pagado (referencia única), ajustes de tasa/negocio, link+QR del catálogo, export CSV.

## 9. Bloque JSON
{"fase":"D01-D04","commit":"75298aa","gate":"verde","typecheck":"ok","lint":"ok","tests":"38/38","rls":"43/43","negativas":"4/4","js_gzip_kb":178.2,"secretos":0,"stock_policy":"A-prima-validar-sin-descontar","motor_tests":"C-pglite-0.6.4-pineado+smoke-real-por-gate","smoke_real":"6/6-verde-2026-12-25","desvios":["stock extraido a 0004 (0003 restaurada)","stock validado sin descuento"],"riesgos":["carrera ultima unidad"],"bloqueos":[],"preguntas":[]}
