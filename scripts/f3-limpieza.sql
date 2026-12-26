-- F3 · Limpieza de los pedidos de prueba creados por scripts/f3-real.mjs.
-- Va por SQL Editor porque los dueños no tienen política DELETE sobre orders (por diseño).
delete from public.orders where customer_phone in ('584140000010', '584140000011');
