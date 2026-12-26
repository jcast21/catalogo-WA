-- F5 · notify_log: registro de fallos de notify-owner (Telegram). Idempotente.
-- Esquema mínimo (PROYECTO.md no lo detalla): negocio, pedido, error y fecha.
-- Lectura: miembros del negocio. Escritura: solo service_role (la Edge Function).

create table if not exists public.notify_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  error text not null,
  created_at timestamptz not null default now()
);

create index if not exists notify_log_business_idx on public.notify_log (business_id, created_at desc);

alter table public.notify_log enable row level security;

drop policy if exists notify_log_lectura_miembros on public.notify_log;
create policy notify_log_lectura_miembros on public.notify_log
  for select to authenticated
  using (public.is_member(business_id));

-- Sin políticas de INSERT/UPDATE/DELETE para clientes: solo service_role (bypass RLS) escribe.
-- Grants como en el resto del esquema (Supabase los da por default privileges); RLS es el filtro:
-- anon/authenticated solo leen lo suyo vía la política de miembros, y no pueden escribir.
grant select, insert, update, delete on public.notify_log to anon, authenticated;
grant all on public.notify_log to service_role;
