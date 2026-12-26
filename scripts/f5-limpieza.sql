-- F5 · Limpieza de los datos de prueba de notify-owner (diagnóstico + gate real).
-- Ejecutar en el SQL Editor (los dueños no tienen DELETE sobre orders ni notify_log).
-- Borra primero notify_log (order_id queda en null al borrar orders) y luego los pedidos.
delete from public.notify_log
  where order_id in (select id from public.orders where customer_phone in ('584140000020', '584140000021'));
delete from public.orders where customer_phone in ('584140000020', '584140000021');
