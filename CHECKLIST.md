# CHECKLIST de entrega — catalogo-ve · commit fe87269
## Puertas automáticas
[x] typecheck · [x] lint (0 warnings) · [x] tests · [x] RLS cross-tenant · [x] build
[x] js gzip 218.9 KB (< 300 total, < 250 inicial) · [x] 0 secretos · [x] migraciones idempotentes
## Seguridad
[x] anon sin lectura de orders/order_items/memberships/profiles (R-01…R-04, REST 9/9 + N-02)
[x] anon sin escritura (R-05, R-06) · [x] cross-tenant lectura y escritura bloqueadas (N-03)
[x] precio manipulado ignorado por el servidor (N-01) · [x] referencia de pago duplicada rechazada (N-04)
[x] límite 5 pedidos/h por teléfono activo (N-05) · [x] XSS almacenado como texto y escapado al render (N-10 + React)
## Funcional
[x] tasa congelada por pedido (valor, fuente, fecha) · [x] stock A′: 0 y qty>N rechazados
[x] wa.me con mensaje completo · [x] aviso Telegram < 10 s (webhook net.http_post + Vault, ~1 s) · [x] offline: encola y envía una vez
## Producción (verificado sobre la URL desplegada)
[x] Deploy sirve la app sin error de configuración (verificado por el supervisor)
[x] Multi-tenant: 2 negocios con fuente de tasa distinta (oficial 948,9664 / paralelo 1.122,5454)
[x] Conversión y redondeo: 16/16 productos correctos a 2 decimales
[x] UI de stock coherente con el servidor (Agotado / Disponibles: N)
[x] Etiqueta visible de fuente + fecha de la tasa (TasaInfo NegocioLayout:91; Carrito:294; Pedido:79)
[x] N-11 imagen → WebP < 200 KB: lógica forzada y testeada (imagen.ts maxKB=200; imagen.test.ts ✔). Subida real de 2 MB en el panel: confirmación visual pendiente.
[x] N-12 offline: encola y envía UNA vez (confirmado por Jimmy)
[x] M-01 sesión expirada → redirige a login (AdminGuard; admin-guard.test.ts ✔)
[x] M-02 consola: 0 errores en recorrido dual-rol (confirmado por Jimmy)
[ ] M-03 Lighthouse: instalable ✔ (manifest standalone + iconos 192/512 + maskable). Performance: la corrida del 2026-12-30 dio 50 pero está contaminada por extensiones de Chrome (Stands AdBlocker 1755 ms, Kortex 827 ms, React DevTools; runWarnings lo advierte). CLS=0 y FCP 1.5 s de la app. Pendiente re-correr en incógnito (sin extensiones) para el score válido ≥ 90.
[x] XSS: sin dangerouslySetInnerHTML en el código (git grep: 0 coincidencias)
[x] Supabase Auth: Site URL y Redirect URLs con el dominio desplegado (confirmado por Jimmy 2026-12-30)
[x] robots.txt agregado (public/robots.txt) — corrige el hallazgo SEO "robots.txt no válido" (el fallback SPA devolvía HTML). Requiere redespliegue.
[ ] Hardening F6 (pendiente, fuera de F7): CSP en modo forzoso, HSTS, X-Frame-Options, COOP, Trusted Types (hallazgos csp-xss/has-hsts/clickjacking-mitigation/origin-isolation/trusted-types-xss de Lighthouse).
## Limitaciones aceptadas (MVP)
- Stock informativo con tope por pedido: sin reserva ni descuento. La disponibilidad final
  la confirma el negocio por WhatsApp. Existe carrera por la última unidad.
- Pagos declarativos (pago móvil, efectivo, Zelle, USDT, Zinli): sin pasarela ni conciliación automática.
- WhatsApp sin Cloud API: sin envío automatizado desde el negocio.
## Firma
Revisado por: ______  Fecha: ______  Resultado: APROBADO / CON OBSERVACIONES