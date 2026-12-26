-- F5 · Database Webhook: AFTER INSERT en orders → notify-owner.
-- PLANTILLA: Jimmy reemplaza los placeholders en el SQL Editor (o crea el webhook desde
-- Dashboard → Database → Webhooks, que es equivalente y más simple).
-- NUNCA commitear el secreto real. El header x-webhook-secret debe coincidir con WEBHOOK_SECRET
-- en Supabase Secrets y en .env local.

-- Requiere la extensión de webhooks de Supabase (ya disponible en proyectos hosted):
create extension if not exists supabase_functions with schema supabase_functions;

drop trigger if exists orders_notify_webhook on public.orders;
create trigger orders_notify_webhook
  after insert on public.orders
  for each row
  execute function supabase_functions.http_request(
    'https://TU-REF.supabase.co/functions/v1/notify-owner',
    'POST',
    '{"Content-Type":"application/json","x-webhook-secret":"PEGA_AQUI_EL_WEBHOOK_SECRET"}',
    '{}',
    '5000'
  );

-- Verificación opcional: select tgname from pg_trigger where tgname = 'orders_notify_webhook';
-- Nota: el payload que envía el webhook es { type:'INSERT', table:'orders', record:{...} },
-- que es exactamente lo que parsearWebhook() espera en notify-owner/logica.ts.
