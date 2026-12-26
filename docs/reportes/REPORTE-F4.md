# REPORTE F4 — Tasas: Edge Function sync-rates, cron y tests de redondeo/congelamiento
Commits: 1a137bd (feat) · 36a726d (test) · b2c1ade (chore) · Fecha: 2026-12-25T20:49:50.778Z · Gate local: VERDE · Gate real: VERDE 4/4 (2026-12-25T21:41:11Z)

## 1. Hecho
- Edge Function `sync-rates` (Deno) en `supabase/functions/sync-rates/`: `index.ts` (entry, service_role solo aquí) + `logica.ts` (pura, agnóstica de plataforma, testeable en Node/vitest).
- `logica.ts`: `parsearDolarapi` valida el arreglo de ve.dolarapi.com (filtra oficial/paralelo, ignora otras fuentes, exige promedio>0 y fecha válida) y `manejarSync` valida `x-cron-secret` (401 si falta/no coincide), 405 si no es POST, fetch→parse→insert, responde `{ok,guardadas,errores}` (200/207/502).
- `index.ts`: `Deno.serve` con fetch real a DolarAPI e insert en `rates` vía REST con service key (Prefer ignore-duplicates). `verify_jwt=false` en `supabase/config.toml`.
- `scripts/f4-cron.sql`: plantilla idempotente (pg_cron+pg_net+Vault, `cron.schedule` 'sync-rates-6h' cada 6 h) con placeholders que Jimmy rellena en el SQL Editor; sin secretos en el repo. El cron mantiene viva la base Free.
- 12 tests backend nuevos: `sync-rates.test.ts` (9: parseo y handler con mocks) + `tasas-redondeo.test.ts` (3: redondeo 2 decimales, half-up, congelamiento de tasa manual ante cambio posterior).
- Selector de fuente + tasa manual (F3) y banner de tasa vieja >24 h (F2) ya existen: sin UI nueva; se verifican contra tasas reales en el gate real.
- `scripts/f4-real.mjs` (4 aserciones: sync ok con secreto→{ok,guardadas:2}, 401 sin él, 405 GET, anon lee tasas frescas). `.env.example` aclara CRON_SECRET local. D-05 registrada (imagen en catálogo aprobada).
- Bundle sin cambios: inicial 83.93 KB gzip, total 187.3 KB (<300). 0 secretos.

## 2. Archivos tocados
1a137bd (feat): 3 archivos, +125 → supabase/functions/sync-rates/{index,logica}.ts, supabase/config.toml.
36a726d (test): 2 archivos, +179 → supabase/tests/{sync-rates,tasas-redondeo}.test.ts.
b2c1ade (chore): 5 archivos, +165/−3 → scripts/{f4-cron.sql,f4-real.mjs}, .env.example, README.md, docs/DECISIONES.md.

## 3. Pruebas
Unitarias src 61/61 (sin cambios) · backend 61/61 (49 previos + 12 nuevos) · negativas nuevas 7/7.
- parsearDolarapi: extrae oficial/paralelo e ignora bitcoin; rechaza no-arreglo; reporta promedio y fecha inválidos sin abortar el resto.
- manejarSync: 401 secreto faltante/incorrecto, 405 GET, camino feliz {ok:true,guardadas:2}, 502 fetch fallido, 502 sin tasas válidas, 207 error de inserción.
- tasas: redondeo 3×100.0055→300.02; half-up 1×100.005→100.01; congelamiento (tasa manual 100→200 tras el pedido no altera rate_value/total_bs ni get_order_status).

## 4. Salida de verify (literal)
FASE F4 · commit b2c1ade
OK   typecheck (11983 ms)
OK   lint (10312 ms)
OK   test (13068 ms)
OK   rls (18377 ms)
OK   build (30368 ms)
js gzip: 187.3 KB · secretos: 0
GATE: VERDE

## 4b. Gate real F4 (f4-real.mjs) — 4/4 VERDE (2026-12-25T21:41:11Z)
OK   1. sync-rates con el secreto correcto guarda oficial y paralelo
OK   2. sync-rates con secreto incorrecto → 401
OK   3. sync-rates rechaza GET → 405
OK   4. anon lee tasas frescas (oficial y paralelo) con fuente y fecha
F4 REAL: 4/4 aserciones
Función desplegada por Jimmy (dashboard, verify_jwt=false, solo CRON_SECRET como secret;
SUPABASE_URL/SERVICE_ROLE auto-inyectados). Sync real contra ve.dolarapi.com guarda tasas
reales; el cron `sync-rates-6h` queda programado (verificable con `select jobname, schedule
from cron.job;`). D-02 cumplida para F4.

## 5. Desviaciones respecto a PROYECTO.md
- La función se parte en `logica.ts` (pura, testeada en Node) + `index.ts` (Deno) para poder probarla sin runtime Deno; el comportamiento es el especificado.
- El cron SQL va como plantilla en `scripts/f4-cron.sql` (no en migrations) porque pg_cron/pg_net/Vault no existen en PGlite y porque lleva secretos que Jimmy rellena en el SQL Editor; no es parte de la cadena de migraciones idempotente.
- Insert en rates vía REST con service key (no supabase-js) para no añadir dependencias al runtime Deno; mismo efecto (upsert ignore-duplicates).
- Gate real de F4: **4/4** tras el deploy de Jimmy (función + CRON_SECRET + f4-cron.sql). Sync real contra DolarAPI verificado en vivo; sin cambios de código.

## 6. Riesgos y deuda técnica
- Gate real F4 4/4 ✔. El cron `sync-rates-6h` queda programado; Jimmy puede confirmar con `select jobname, schedule from cron.job;`.
- El cron depende de que CRON_SECRET coincida en 3 sitios (Supabase Secrets, Vault, .env); si difiere, el sync da 401. Documentado en README.
- DolarAPI puede cambiar forma/caída: la función responde 502 con errores y no corrompe rates (solo inserta filas válidas). Banner de tasa vieja cubre la caída prolongada.
- Persisten 4 vulns moderadas build-time de F0 (workbox/glob).

## 7. Decisiones que necesito del supervisor
1. ¿Conforme con partir la función en logica.ts (testeable en Node) + index.ts (Deno) y el cron como plantilla SQL fuera de migrations? Sí/No
2. (D-05 ya ratificada: imagen en catálogo público.)

## 8. Próxima fase: F5 Automatización y offline (alcance propuesto)
- Edge Function `notify-owner` + Database Webhook (INSERT orders) → Telegram; tabla `notify_log`.
- Dexie: cache de catálogo por slug + carrito persistente + `outbox`; checkout offline encolado que se envía al reconectar (pedido rechazado por stock → error sin perder carrito, nota D-01).
- PWA instalable (manifest+iconos reales), banner offline, QR; tests de outbox y reconexión.

## 9. Bloque JSON
{"fase":"F4","commit":"b2c1ade","gate":"verde","typecheck":"ok","lint":"ok","tests":"61/61","rls":"61/61","negativas":"7/7","js_gzip_kb":187.3,"secretos":0,"stock_policy":"A-prima-validar-sin-descontar","motor_tests":"C-pglite-0.6.4-pineado+smoke-real-por-gate","smoke_real":"f2-6/6; f3-10/10; f4-4/4-verde-2026-12-25","desvios":["funcion partida logica+index","cron plantilla fuera de migrations","insert REST con service key"],"riesgos":["CRON_SECRET debe coincidir en 3 sitios","DolarAPI caida -> 502 + banner tasa vieja"],"bloqueos":[],"preguntas":["¿logica+index y cron plantilla OK?"]}
