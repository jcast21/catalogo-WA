# REPORTE F1 — Datos: migraciones, RLS, RPCs y seed
Commits: 556b8b6 (feat) + b3d7a8f (test) · Fecha: 2026-12-25T18:20:22.691Z · Gate: VERDE

## 1. Hecho
- 3 migraciones idempotentes: esquema (8 tablas + índices + único parcial anti-fraude `payment_reference`), RLS en las 8 tablas + helper `is_member` SECURITY DEFINER STABLE, RPCs `create_order`/`get_order_status` + `url_encode` + grants.
- `create_order`: validación SQL (nombre 2..80, teléfono VE, items 1..30, qty 1..99, delivery exige dirección), anti-spam 5 pedidos/60 min por teléfono+negocio, precios recalculados desde `products` (ignora precios del cliente), tasa congelada (valor/fuente/fecha) + `rate_stale` >24 h, tasa manual, código base32 con reintentos, mensaje wa.me con formato exacto encodeado en servidor.
- `seed.sql` idempotente: 2 negocios demo × 8 productos + 4 categorías + tasas demo (oficial 100 / paralelo 125, ficticias, etiquetadas).
- RLS: lectura pública solo de catálogo activo; anon sin acceso a orders/order_items/memberships/profiles ni escrituras; miembros solo su negocio (ven su catálogo inactivo); orders se crean únicamente vía RPC.
- Arnés de tests con PGlite 0.6.4 (Postgres WASM embebido, sin Docker, aprobado por Jimmy): stub `auth.users`/`auth.uid()` con semántica JWT sub + roles reales anon/authenticated/service_role; las migraciones se aplican sin modificar.
- 40 tests nuevos en `supabase/tests/`: cross-tenant 18, RPC 18, idempotencia 2, arnés 2. Unitarias src 9/9 sin cambios.
- Gate VERDE; 3 errores corregidos en el intento 1 (orden FK en fixture, punto final de `to_char` en tasa, test que leía orders como anon). Sin segundo intento.
- Frontend sin cambios; bundle 82.3 KB gzip; 0 secretos.

## 2. Archivos tocados
`git diff --stat HEAD~1` (b3d7a8f, test): 8 archivos, +591/−4 → supabase/tests/{helpers/db.ts, rls-cross-tenant, rpc-create-order, idempotencia, rls-harness}, vitest.rls.config.ts, package.json, package-lock.json.
Commit 556b8b6 (feat): 5 archivos, +550/−1 → supabase/migrations/×3, supabase/seed.sql, .gitkeep eliminado.

## 3. Pruebas
Unitarias 9/9 · RLS+RPC+idempotencia 40/40 · negativas 25/25 (incluidas en 40; 35 aserciones: 19 rechazos por excepción, 14 conteos/updates en 0, 2 campos ausentes).
- cross-tenant: anon no lee orders/items/memberships/profiles; anon no inserta orders ni escribe rates; A no lee inactivos de B, no actualiza/borra/inserta productos de B, no lee/edita orders de B, no ve memberships/perfiles de B; miembro ve su negocio inactivo.
- RPC: nombre/teléfono/items/qty/delivery/slug/producto inválidos (7), anti-spam sexto pedido, `get_order_status` con last4 incorrecto/código inexistente/last4 inválido; precios manipulados ignorados; tasa congelada; `rate_stale`; tasa manual; mensaje wa.me exacto.
- idempotencia: migraciones ×2 y seed ×2 sin error ni duplicados.

## 4. Salida de verify (literal)
FASE F1 · commit b3d7a8f
OK   typecheck (5027 ms)
OK   lint (3441 ms)
OK   test (4096 ms)
OK   rls (11655 ms)
OK   build (11071 ms)
js gzip: 82.3 KB · secretos: 0
GATE: VERDE

## 5. Desviaciones respecto a PROYECTO.md
- Tests con PGlite en vez de Supabase local completo (aprobado por Jimmy el 2026-12-25): no ejercita PostgREST/GoTrue; RLS y RPCs probadas con roles reales a nivel SQL. Migraciones compatibles con `supabase db push`.
- Índices de apoyo extra (anti-spam, memberships.user_id, rates por fuente, FKs) además de los 3+1 del spec.
- Checks de hardening no explícitos: `whatsapp_phone ~ '^58[0-9]{10}$'`, `stock >= 0`, `orders.rate_source` con check.
- Teléfono normalizado a formato 58 al crear el pedido (anti-spam robusto); línea "Nota:" se omite si va vacía; tasa con hasta 4 decimales sin ceros finales.
- `notify_log` se crea en F5 y el bucket Storage en F3 (sus fases los definen).

## 6. Riesgos y deuda técnica
- `auth.uid()` es stub en tests: falta validar contra GoTrue/PostgREST reales (F3 o Supabase local).
- RPCs aún no ejercidas vía HTTP/supabase-js (F2 las consumirá desde el cliente).
- Tasas del seed son ficticias; `sync-rates` (F4) las reemplazará cada 6 h.
- `create_order` no descuenta ni valida `stock` (hoy informativo); decidir política en F2/F3.
- Persisten 4 vulns moderadas build-time de F0 (workbox/glob, vigiladas).

## 7. Decisiones que necesito del supervisor
1. ¿PGlite queda como motor permanente de tests RLS (sin Docker en CI)? Sí/No
2. ¿`stock` es informativo o `create_order` debe validarlo/descontarlo? Sí/No
3. ¿Se aprueban los índices y checks extra de hardening? Sí/No

## 8. Próxima fase: F2 Cliente (alcance propuesto)
- Catálogo público por slug (tasas desde DB) + carrito persistente (Dexie) + checkout con validación zod.
- Confirmación con botón wa.me + copiar mensaje + link/QR de seguimiento; consume `create_order` vía supabase-js.
- Tests del flujo cliente y de manipulación de precios desde la UI; banner de tasa vieja.

## 9. Bloque JSON
{"fase":"F1","commit":"b3d7a8f","gate":"verde","typecheck":"ok","lint":"ok","tests":"9/9","rls":"40/40","negativas":"25/25","js_gzip_kb":82.3,"secretos":0,"desvios":["PGlite en vez de Supabase local (aprobado)","índices y checks extra de hardening"],"riesgos":["auth.uid() stub: falta PostgREST/GoTrue","tasas demo ficticias hasta F4","stock sin política definida"],"bloqueos":[],"preguntas":["¿PGlite permanente?","¿stock informativo o se descuenta?","¿hardening extra OK?"]}
