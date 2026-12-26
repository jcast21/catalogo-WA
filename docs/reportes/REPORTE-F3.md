# REPORTE F3 — Dueño: auth, panel, CRUD con Storage, pedidos y estados
Commits: d4deb9f (feat) · e1a6cf9 (test) · d7c1527 (chore) · 5b94b14 (0004) · Fecha: 2026-12-25T20:34:39.787Z · Gate local: VERDE · Gate real: VERDE 10/10 (2026-12-25T20:40:53Z)

## 1. Hecho
- Auth real: `AuthProvider` (sesión Supabase, import dinámico de supabase-js para no inflar el chunk inicial), `/login` email+password con zod y errores visibles, `AdminGuard` que exige sesión + membership del negocio (redirige a /login o niega acceso).
- Panel `/b/:slug/admin` con 4 secciones: Pedidos (filtros estado+búsqueda, cambio de estado, marcar pagado con método+referencia obligatoria, export CSV), Productos (CRUD, imagen→WebP<200KB en navegador, upload a `{business_id}/`, borrado), Categorías (CRUD), Ajustes (whatsapp/telegram/color/fuente de tasa+manual, link+QR del catálogo).
- Migración 0005: bucket `product-images` público + 4 políticas storage (lectura pública; insert/update/delete solo miembros dentro de su carpeta uuid, con guard regex). Idempotente.
- Referencia de pago duplicada → mensaje claro (mapeo del código 23505); el índice único parcial de F1 lo respalda.
- 23 tests unitarios nuevos (login, guard, pedidos, productos, categorías, ajustes, CSV, WebP, api) + 6 tests SQL de storage. Stub storage test-only en el arnés PGlite (fuera de migraciones, como el de auth).
- `scripts/f3-real.mjs` (10 aserciones: GoTrue password grant, RLS con JWT de dueño, Storage real incl. carpeta ajena 403, referencia duplicada 409/23505) + `f3-setup.sql` + `f3-limpieza.sql`. `.env.example` +4 nombres vacíos (credenciales dueños demo).
- Bundle: chunk inicial 83.93 KB gzip (supabase-js y admin quedan lazy); total JS 187.3 KB (<300). 0 secretos.

## 2. Archivos tocados
d4deb9f (feat): 19 archivos, +1328/−15 → migración 0005, src/features/{auth,admin}/×10, src/lib/{csv,imagen}.ts, src/pages/{Login,Admin,Catalogo}.tsx, src/app/{App,router}.tsx, src/features/catalogo/api.ts.
e1a6cf9 (test): 16 archivos, +555/−4 → src/test/×9 nuevos + fixtures y 4 mocks actualizados, supabase/tests/{helpers/db.ts, storage-rls.test.ts}.
d7c1527 (chore): 5 archivos, +247/−8 → scripts/f3-{real.mjs,setup.sql,limpieza.sql}, .env.example, README.md.
5b94b14 (0004): 2 archivos, +208/−9 → migración 0004_stock.sql (nueva) y 0003 restaurada a versión F1 (decisión supervisor "0004").

## 3. Pruebas
Unitarias 61/61 · RLS+RPC+storage+idempotencia 49/49 · negativas nuevas 14/14.
- login: valida antes de Auth, error visible si Auth rechaza. guard: redirige sin sesión, niega sin membership.
- pedidos: exige referencia, referencia duplicada→mensaje claro, filtra, cambia estado, exporta CSV. productos: valida precio>0, guarda valores. ajustes: rechaza whatsapp no-58, exige tasa manual.
- storage SQL: anon no sube, miembro no sube a carpeta ajena, rechaza path non-uuid, borra lo suyo no lo ajeno (lectura pública y subida propia OK). api: upload a carpeta del negocio, mapeo 23505.
- WebP: reduce calidad hasta <200KB, falla con mensaje si ni la calidad mínima alcanza. CSV: escapa comas/comillas/saltos.

## 4. Salida de verify (literal)
FASE F3 · commit 5b94b14
OK   typecheck (12649 ms)
OK   lint (13462 ms)
OK   test (15328 ms)
OK   rls (14911 ms)
OK   build (23351 ms)
js gzip: 187.3 KB · secretos: 0
GATE: VERDE

## 4b. Gate real F3 (f3-real.mjs) — 10/10 VERDE (2026-12-25T20:40:53Z)
OK   1. GoTrue real: los dos dueños inician sesión
OK   2. Membresías: A ve la suya, no la de B
OK   3. A actualiza un producto propio (y restaura el precio)
OK   4. A no puede editar ni borrar productos de B (0 filas)
OK   5. A no puede insertar productos en B (RLS 42501)
OK   6. Pedidos: A ve los suyos, no los de B
OK   7. Marcar pagado: referencia única (duplicada → 409/23505)
OK   8. A cambia el estado de un pedido propio
OK   9. Storage real: A sube a su carpeta, lectura pública, y borra
OK   10. Storage real: A no puede subir a la carpeta de B
F3 REAL: 10/10 aserciones
Historial: el intento 1 dio 4/10 por membresías faltantes (f3-setup.sql no aplicado); tras el
fix de datos de Jimmy, 10/10 sin cambios de código. GoTrue, RLS con JWT de dueño, Storage real
(incl. carpeta ajena 403) y referencia duplicada 409/23505 verificados en vivo (D-02 cumplida).
Pendiente: limpieza de los pedidos de prueba con scripts/f3-limpieza.sql (SQL Editor de Jimmy).

## 5. Desviaciones respecto a PROYECTO.md
- El catálogo público ahora muestra la imagen del producto si existe (extensión menor a F2 para que el CRUD de imágenes de F3 sea visible); reportado.
- Stub de storage en el arnés PGlite (test-only, fuera de migraciones) para probar 0005 sin Docker; la verificación contra Storage real vive en f3-real.mjs (D-02).
- Verificación real de F3 (GoTrue/Storage): intento 1 → 4/10 por membresías faltantes (datos de setup, no código); tras f3-setup.sql de Jimmy → **10/10** sin cambios de código. D-02 cumplida.
- Stock extraído a migración 0004 por decisión del supervisor ("0004", 2026-12-25); 0003 restaurada a su versión F1. Cadena 0001→0005, 49/49 tests.

## 6. Riesgos y deuda técnica
- Gate real F3 10/10 ✔; pendiente solo la limpieza de pedidos de prueba (f3-limpieza.sql, SQL Editor de Jimmy).
- WebP en navegadores antiguos: si toBlob no soporta webp puede devolver PNG; el tamaño se valida igual pero el tipo podría diferir. Aceptar para MVP.
- CSV exporta los pedidos cargados en memoria (sin paginación server-side); suficiente para el volumen MVP.
- Persisten 4 vulns moderadas build-time de F0 (workbox/glob).

## 7. Decisiones que necesito del supervisor
1. ¿Conforme con mostrar la imagen del producto en el catálogo público (extensión menor a F2)? Sí/No
2. ~~¿0003 in situ o 0004?~~ → RESUELTA: "0004" (Jimmy, 2026-12-25). Hecho en commit 5b94b14.

## 8. Próxima fase: F4 Tasas (alcance propuesto)
- Edge Function `sync-rates` (Deno): valida x-cron-secret, fetch ve.dolarapi.com, upsert rates (oficial/paralelo), verify_jwt=false.
- cron SQL (pg_cron + pg_net + Vault) cada 6 h; banner de tasa vieja (ya en cliente) y tests de redondeo/congelamiento.
- Selector de fuente + tasa manual ya existen en Ajustes (F3); F4 los conecta al sync real y prueba la función desplegada.

## 9. Bloque JSON
{"fase":"F3","commit":"5b94b14","gate":"verde","typecheck":"ok","lint":"ok","tests":"61/61","rls":"49/49","negativas":"14/14","js_gzip_kb":187.3,"secretos":0,"stock_policy":"A-prima-validar-sin-descontar","motor_tests":"C-pglite-0.6.4-pineado+smoke-real-por-gate","smoke_real":"f2-6/6-verde; f3-10/10-verde-2026-12-25","desvios":["imagen en catalogo publico","stub storage test-only","stock extraido a 0004"],"riesgos":["webp navegadores antiguos","limpieza pedidos prueba pendiente"],"bloqueos":[],"preguntas":["¿imagen en catálogo OK?"]}
