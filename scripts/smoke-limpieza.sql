-- D-03: limpieza del smoke real. Ejecutar en el SQL Editor al terminar.
-- Borra en cascada productos, pedidos e items del negocio smoke.
-- La limpieza va por SQL Editor porque anon no puede borrar y service_role
-- está prohibido fuera de Edge Functions (QWEN.md, regla 7).
delete from public.businesses where slug = 'smoke-test';
