-- F1 · Esquema base de catalogo-ve. Idempotente: aplicable dos veces sin error.
-- Modelo de datos según PROYECTO.md (8 tablas, todas con RLS en la migración 0002).

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  whatsapp_phone text not null check (whatsapp_phone ~ '^58[0-9]{10}$'),
  telegram_chat_id text,
  rate_source text not null default 'oficial' check (rate_source in ('oficial','paralelo','manual')),
  rate_manual numeric(14,4),
  theme_color text,
  logo_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','staff')),
  primary key (business_id, user_id)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  sort integer not null default 0
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  price_usd numeric(10,2) not null check (price_usd > 0),
  image_path text,
  unit text not null default 'unidad',
  stock integer check (stock is null or stock >= 0),
  is_active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tabla GLOBAL de tasas, compartida por todos los tenants. Solo escribe la Edge Function (service_role).
create table if not exists public.rates (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('oficial','paralelo')),
  value numeric(14,4) not null check (value > 0),
  source_updated_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  unique (source, fetched_at)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  customer_note text,
  delivery_type text not null check (delivery_type in ('pickup','delivery')),
  address text,
  total_usd numeric(10,2) not null,
  rate_value numeric(14,4) not null,
  rate_source text not null check (rate_source in ('oficial','paralelo','manual')),
  rate_fetched_at timestamptz not null,
  total_bs numeric(14,2) not null,
  status text not null default 'nuevo' check (status in ('nuevo','confirmado','pagado','entregado','cancelado')),
  payment_method text,
  payment_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name_snapshot text not null,
  price_usd_snapshot numeric(10,2) not null,
  qty integer not null check (qty > 0),
  subtotal_usd numeric(10,2) not null
);

-- Índices de PROYECTO.md
create index if not exists products_business_active_idx on public.products (business_id, is_active);
create index if not exists orders_business_created_idx on public.orders (business_id, created_at desc);
create index if not exists orders_business_status_idx on public.orders (business_id, status);
-- Anti-fraude: referencias de pago repetidas en el mismo negocio deben fallar.
create unique index if not exists orders_payment_ref_unica on public.orders (business_id, payment_reference)
  where payment_reference is not null;

-- Índices de apoyo (anti-spam, helper is_member, última tasa, lecturas por FK)
create index if not exists orders_phone_spam_idx on public.orders (business_id, customer_phone, created_at desc);
create index if not exists memberships_user_idx on public.memberships (user_id);
create index if not exists rates_source_fetched_idx on public.rates (source, fetched_at desc);
create index if not exists categories_business_idx on public.categories (business_id);
create index if not exists order_items_order_idx on public.order_items (order_id);
