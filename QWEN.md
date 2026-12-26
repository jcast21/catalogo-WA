# QWEN.md — Contexto y reglas del proyecto catalogo-ve

## Idioma
Responde y comenta el código en español. UI en español (es-VE). Moneda: USD y Bs.

## Rol
Actúas como desarrollador full-stack senior. Trabajas por FASES definidas en PROYECTO.md.
Al terminar cada fase: resumen de archivos creados, comandos ejecutados, resultado de
tests/build y qué falta. NO avances a la siguiente fase sin mi confirmación.

## Restricciones duras (no negociables)
1. Solo servicios con plan gratuito permanente y SIN tarjeta: Supabase Free, Cloudflare
   Pages/Workers Free, GitHub, Telegram Bot API, ve.dolarapi.com.
2. PROHIBIDO: WhatsApp Cloud API, Twilio, BSPs, Stripe, pasarelas que exijan tarjeta,
   y librerías no oficiales de WhatsApp (whatsapp-web.js, Baileys, Venom).
3. WhatsApp se usa ÚNICAMENTE con enlaces https://wa.me/<numero>?text=<mensaje encodeado>.
4. No inventes endpoints ni versiones de librerías. Si dudas, pregunta o consulta docs.
5. Nada de secretos en el código, en el chat ni en commits. Solo `.env.example` con
   nombres vacíos. `.env*` en .gitignore desde el primer commit.
6. Precios y totales se calculan SIEMPRE en el servidor (RPC). El cliente nunca envía precios.
7. RLS activado en TODAS las tablas. `service_role` solo dentro de Edge Functions.
8. Migraciones idempotentes y versionadas en /supabase/migrations. Nada de cambios
   manuales irreversibles sin avisarme.
9. No hagas `git push` ni despliegues sin mi aprobación explícita.
10. Presupuesto de recursos: bundle inicial < 250 KB gzip, imágenes WebP < 200 KB,
    egress mínimo (las tasas se leen de la DB, no de la API en cada visita).

## Stack fijado
Vite + React + TypeScript + TailwindCSS + React Router + @supabase/supabase-js v2 +
zod (validación) + Dexie (IndexedDB) + vite-plugin-pwa (Workbox) + vitest (tests) +
qrcode (QR). Edge Functions en Deno (Supabase). Sin librerías de pago.

## Calidad
- `npm run build` y `npm run test` deben pasar antes de cerrar cada fase.
- Commits pequeños con Conventional Commits (feat:, fix:, chore:, docs:, test:).
- Accesibilidad básica: labels, foco visible, contraste, navegación por teclado.
- Manejo de errores visible para el usuario (nada de fallos silenciosos).