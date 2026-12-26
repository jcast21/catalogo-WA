import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const raiz = process.cwd()
const dirMigraciones = join(raiz, 'supabase', 'migrations')

export const NEGOCIO_A = '11111111-1111-1111-1111-111111111111'
export const NEGOCIO_B = '22222222-2222-2222-2222-222222222222'
export const NEGOCIO_INACTIVO = '33333333-3333-3333-3333-333333333333'
export const USUARIO_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1'
export const USUARIO_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2'
export const PRODUCTO_A1 = 'aaaaaaaa-0000-0000-0000-000000000001'
export const PRODUCTO_B1 = 'bbbbbbbb-0000-0000-0000-000000000001'
export const PRODUCTO_A_INACTIVO = 'aaaaaaaa-0000-0000-0000-000000000009'
export const PRODUCTO_B_INACTIVO = 'bbbbbbbb-0000-0000-0000-000000000009'

export interface ResultadoPedido {
  code: string
  total_usd: number
  total_bs: number
  rate_value: number
  rate_source: string
  rate_fetched_at: string
  rate_stale: boolean
  whatsapp_url: string
}

export function archivosMigracion(): string[] {
  return readdirSync(dirMigraciones).filter((f) => f.endsWith('.sql')).sort()
}

// Stub del esquema auth de Supabase: en local solo hace falta auth.users y auth.uid()
// con la misma semántica (sub del JWT). Las migraciones reales no se modifican.
const stubAuth = `
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key,
  email text
);
create or replace function auth.uid() returns uuid
language sql stable
as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;
grant usage on schema auth to anon, authenticated, service_role;
`

// Stub test-only del esquema storage de Supabase (buckets/objects/foldername) para aplicar
// la migración 0005 sin modificar. La verificación contra Storage real vive en scripts/f3-real.mjs.
const stubStorage = `
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text not null,
  owner uuid,
  created_at timestamptz not null default now(),
  unique (bucket_id, name)
);
create or replace function storage.foldername(name text)
returns text[]
language sql immutable
as $$
  select case
    when position('/' in name) = 0 then '{}'::text[]
    else (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  end
$$;
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated;
grant all on storage.objects to service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;
`

export async function crearDb(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(stubAuth)
  await db.exec(stubStorage)
  for (const archivo of archivosMigracion()) {
    await db.exec(readFileSync(join(dirMigraciones, archivo), 'utf8'))
  }
  await db.exec(readFileSync(join(raiz, 'supabase', 'seed.sql'), 'utf8'))
  return db
}

export async function comoAdmin(db: PGlite): Promise<void> {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claims', '', false)")
}

export async function comoAnon(db: PGlite): Promise<void> {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claims', '', false)")
  await db.exec('set role anon')
}

export async function comoUsuario(db: PGlite, userId: string): Promise<void> {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ sub: userId, role: 'authenticated' })
  ])
  await db.exec('set role authenticated')
}

export async function crearUsuario(db: PGlite, id: string, email: string): Promise<void> {
  await comoAdmin(db)
  await db.query('insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing', [id, email])
}

export async function crearMembresia(db: PGlite, negocioId: string, userId: string, rol: 'owner' | 'staff'): Promise<void> {
  await comoAdmin(db)
  await db.query(
    'insert into public.memberships (business_id, user_id, role) values ($1, $2, $3) on conflict do nothing',
    [negocioId, userId, rol]
  )
}

export async function crearPedido(db: PGlite, slug: string, payload: unknown): Promise<ResultadoPedido> {
  const r = await db.query<{ create_order: ResultadoPedido }>(
    'select public.create_order($1, $2::jsonb)',
    [slug, JSON.stringify(payload)]
  )
  return r.rows[0].create_order
}

export const payloadBase = {
  customer_name: 'María Pérez',
  customer_phone: '04141234567',
  delivery_type: 'pickup',
  items: [{ product_id: PRODUCTO_A1, qty: 2 }]
}
