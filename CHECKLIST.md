# CHECKLIST de entrega — catalogo-ve · commit fe87269
## Puertas automáticas
[x] typecheck · [x] lint (0 warnings) · [x] tests · [x] RLS cross-tenant · [x] build
[x] js gzip 218.9 KB (< 300 total, < 250 inicial) · [x] 0 secretos · [x] migraciones idempotentes
## Seguridad
[ ] anon sin lectura de orders/order_items/memberships/profiles (R-01…R-04)
[ ] anon sin escritura (R-05, R-06) · [ ] cross-tenant lectura y escritura bloqueadas
[ ] precio manipulado ignorado por el servidor · [ ] referencia de pago duplicada rechazada
[ ] límite 5 pedidos/h por teléfono activo · [ ] XSS almacenado como texto y escapado al render
## Funcional
[ ] tasa congelada por pedido (valor, fuente, fecha) · [ ] stock A′: 0 y qty>N rechazados
[ ] wa.me con mensaje completo · [ ] aviso Telegram < 10 s · [ ] offline: encola y envía una vez
## Limitaciones aceptadas (MVP)
- Stock informativo con tope por pedido: sin reserva ni descuento. La disponibilidad final
  la confirma el negocio por WhatsApp. Existe carrera por la última unidad.
- Pagos declarativos (pago móvil, efectivo, Zelle, USDT, Zinli): sin pasarela ni conciliación automática.
- WhatsApp sin Cloud API: sin envío automatizado desde el negocio.
## Firma
Revisado por: ______  Fecha: ______  Resultado: APROBADO / CON OBSERVACIONES