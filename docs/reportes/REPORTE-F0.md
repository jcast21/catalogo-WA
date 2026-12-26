# REPORTE F0 — Andamiaje
Commit: b1182d8 · Fecha: 2026-12-25T18:05:55.118Z · Gate: VERDE

## 1. Hecho
- Andamiaje Vite 8.4.6 + React 19.3 + TS 6.0.3 (strict) + Tailwind 4.3.5 + React Router 8.5.5 + vite-plugin-pwa 2.0.0 (manifest es-VE, iconos 192/512, generateSW, 9 entradas de precache).
- 6 rutas de PROYECTO.md + 404 con páginas placeholder; sin lógica de negocio.
- `src/lib/env.ts` (validación zod 4) y `src/lib/supabase.ts` (cliente v2, aún no consumido por la UI).
- vitest 5.1.2 + Testing Library (jsdom): 9 tests unitarios; `test:rls` con config independiente: 2 tests estructurales.
- `.env.example` (nombres vacíos), `.gitignore` con `.env*` desde el commit raíz, README, ESLint flat 0 warnings.
- `scripts/generar-iconos.mjs`: PNG placeholder sin dependencias; preview HTTP 200 en /, manifest, sw.js e icono.
- `node scripts/verify.mjs F0` → VERDE a la primera; js gzip total 82.3 KB; 0 secretos.

## 2. Archivos tocados
Commit raíz (sin HEAD~1): 43 archivos, +10140 (`git show --stat HEAD`).
configs raíz 11 · docs 4 · .vscode/.qwen 2 · public/icons 2 · scripts 2 · src 19 · supabase 3. package-lock.json aporta 9207 líneas.

## 3. Pruebas
Unitarias 9/9 · RLS 2/2 (estructural F0) · negativas 2/2.
- smoke: landing /, /login, /b/:slug, /b/:slug/carrito, 404.
- env: configuración válida, URL inválida (negativa), anon key vacía (negativa), nombre por defecto.
- rls-harness: existe supabase/migrations, existe supabase/functions.

## 4. Salida de verify (literal)
FASE F0 · commit b1182d8
OK   typecheck (4584 ms)
OK   lint (4572 ms)
OK   test (6099 ms)
OK   rls (1970 ms)
OK   build (26161 ms)
js gzip: 82.3 KB · secretos: 0
GATE: VERDE

## 5. Desviaciones respecto a PROYECTO.md
- react-router 8.5.5 (estable actual) en vez de la v7 citada en el plan; API declarativa idéntica.
- `test:rls` en F0 es arnés estructural (aprobado en el plan); cross-tenant reales en F1 con Supabase local.
- Ninguna otra: sin lógica de negocio, sin migraciones, sin push ni deploy.

## 6. Riesgos y deuda técnica
- npm audit: 4 moderadas en cadena build-time workbox-build→glob/minimatch (vite-plugin-pwa 2.0.0); no llegan al bundle del navegador; el "fix" fuerza downgrade incompatible con Vite 8. Vigilar upstream.
- Iconos placeholder de color sólido: reemplazar por logo real antes de F6.
- `supabase.ts` lanza al importarse sin .env completo (error visible); documentar antes de consumirlo en F2/F3.
- Sin navegador automatizado en esta sesión: consola verificada vía jsdom (0 errores) y preview HTTP 200; recorrido real en F2.
- Avisos LF→CRLF en Windows (cosmético); evaluar .gitattributes en F6.

## 7. Decisiones que necesito del supervisor
1. ¿Mantener react-router v8 (estable) en vez de v7? Sí/No
2. ¿Tests RLS cross-tenant reales en F1 con Supabase local (CLI + Docker)? Sí/No
3. ¿Dejar las 4 vulns moderadas de build-time como deuda vigilada (sin downgrade)? Sí/No

## 8. Próxima fase: F1 Datos (alcance propuesto)
- Migraciones idempotentes: tablas, índices, RLS en todas, helper `is_member`, RPCs `create_order` y `get_order_status`.
- Seed: 2 negocios demo × 8 productos; Supabase local para pruebas.
- Tests cross-tenant: usuario A no lee/escribe datos de B; anon no lee orders; el servidor ignora precios del cliente.

## 9. Bloque JSON
{"fase":"F0","commit":"b1182d8","gate":"verde","typecheck":"ok","lint":"ok","tests":"9/9","rls":"2/2","negativas":"2/2","js_gzip_kb":82.3,"secretos":0,"desvios":["react-router v8 en vez de v7","test:rls estructural en F0"],"riesgos":["4 vulns moderadas build-time (workbox/glob)","iconos placeholder"],"bloqueos":[],"preguntas":["¿react-router v8?","¿RLS reales en F1 con Supabase local?","¿deuda audit moderada vigilada?"]}
