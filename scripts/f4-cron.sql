-- F4 · Programación de sync-rates cada 6 h (pg_cron + pg_net + Vault), patrón oficial Supabase.
-- PLANTILLA: Jimmy reemplaza los dos placeholders en el SQL Editor antes de ejecutar.
-- NUNCA commitear valores reales. Idempotente: se puede re-ejecutar sin duplicar.
-- El cron cada 6 h también mantiene viva la base (el plan Free pausa tras 7 días sin actividad).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Secretos en Vault (idempotente: no recrea si ya existen).
-- Reemplaza 'https://TU-REF.supabase.co' por la URL real del proyecto.
-- Reemplaza 'PEGA_AQUI_UN_SECRETO_LARGO_ALEATORIO' por el MISMO valor que CRON_SECRET
-- en Supabase Secrets y en .env (debe coincidir con el que valida la función).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'project_url') then
    perform vault.create_secret('https://TU-REF.supabase.co', 'project_url');
  end if;
  if not exists (select 1 from vault.secrets where name = 'cron_secret') then
    perform vault.create_secret('PEGA_AQUI_UN_SECRETO_LARGO_ALEATORIO', 'cron_secret');
  end if;
end
$$;

-- Reprograma el job (idempotente: elimina el anterior si existe).
do $$
begin
  if exists (select 1 from cron.job where jobname = 'sync-rates-6h') then
    perform cron.unschedule('sync-rates-6h');
  end if;
  perform cron.schedule(
    'sync-rates-6h',
    '0 */6 * * *',
    $cron$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
               || '/functions/v1/sync-rates',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
        ),
        body := '{}'::jsonb
      );
    $cron$
  );
end
$$;

-- Verificación opcional: select jobname, schedule from cron.job where jobname = 'sync-rates-6h';
