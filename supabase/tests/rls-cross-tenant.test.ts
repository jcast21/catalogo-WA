import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  NEGOCIO_A,
  NEGOCIO_B,
  NEGOCIO_INACTIVO,
  PRODUCTO_A_INACTIVO,
  PRODUCTO_B1,
  PRODUCTO_B_INACTIVO,
  USUARIO_A,
  USUARIO_B,
  comoAdmin,
  comoAnon,
  comoUsuario,
  crearDb,
  crearMembresia,
  crearPedido,
  crearUsuario,
  payloadBase
} from './helpers/db'

let db: PGlite

async function contar(tabla: string, donde = ''): Promise<number> {
  const r = await db.query<{ n: string }>(`select count(*)::text as n from public.${tabla} ${donde}`)
  return Number(r.rows[0].n)
}

beforeAll(async () => {
  db = await crearDb()
  await crearUsuario(db, USUARIO_A, 'dueno-a@ejemplo.com')
  await crearUsuario(db, USUARIO_B, 'dueno-b@ejemplo.com')
  await crearMembresia(db, NEGOCIO_A, USUARIO_A, 'owner')
  await crearMembresia(db, NEGOCIO_B, USUARIO_B, 'owner')

  await comoAdmin(db)
  await db.query(
    `insert into public.businesses (id, slug, name, whatsapp_phone, is_active)
     values ($1, 'negocio-inactivo', 'Negocio Inactivo', '584121234567', false)`,
    [NEGOCIO_INACTIVO]
  )
  await crearMembresia(db, NEGOCIO_INACTIVO, USUARIO_A, 'staff')
  await comoAdmin(db)
  await db.query(
    `insert into public.products (id, business_id, name, price_usd, is_active)
     values ($1, $2, 'Producto oculto A', 9.99, false), ($3, $4, 'Producto oculto B', 8.88, false)`,
    [PRODUCTO_A_INACTIVO, NEGOCIO_A, PRODUCTO_B_INACTIVO, NEGOCIO_B]
  )
  await db.query('insert into public.profiles (id, full_name) values ($1, $2), ($3, $4)', [
    USUARIO_A, 'Dueño A', USUARIO_B, 'Dueño B'
  ])

  await comoAnon(db)
  await crearPedido(db, 'bodega-demo', payloadBase)
  await crearPedido(db, 'arepera-demo', {
    ...payloadBase,
    customer_phone: '04241234567',
    items: [{ product_id: PRODUCTO_B1, qty: 1 }]
  })
}, 120000)

afterAll(async () => {
  await db.close()
})

describe('RLS: lectura pública (anon)', () => {
  it('lee solo negocios activos', async () => {
    await comoAnon(db)
    expect(await contar('businesses')).toBe(2)
    expect(await contar('businesses', `where id = '${NEGOCIO_INACTIVO}'`)).toBe(0)
  })

  it('lee solo productos activos de negocios activos', async () => {
    await comoAnon(db)
    expect(await contar('products')).toBe(16)
    expect(await contar('products', `where id = '${PRODUCTO_A_INACTIVO}'`)).toBe(0)
  })

  it('lee categorías de negocios activos', async () => {
    await comoAnon(db)
    expect(await contar('categories')).toBe(4)
  })

  it('lee la tabla global de tasas', async () => {
    await comoAnon(db)
    expect(await contar('rates')).toBe(2)
  })
})

describe('RLS: anon bloqueado en datos privados', () => {
  it('no lee orders', async () => {
    await comoAnon(db)
    expect(await contar('orders')).toBe(0)
  })

  it('no lee order_items', async () => {
    await comoAnon(db)
    expect(await contar('order_items')).toBe(0)
  })

  it('no lee memberships', async () => {
    await comoAnon(db)
    expect(await contar('memberships')).toBe(0)
  })

  it('no lee profiles', async () => {
    await comoAnon(db)
    expect(await contar('profiles')).toBe(0)
  })

  it('no puede insertar orders directamente (solo vía RPC)', async () => {
    await comoAnon(db)
    await expect(
      db.query(
        `insert into public.orders (business_id, code, customer_name, customer_phone, delivery_type,
          total_usd, rate_value, rate_source, rate_fetched_at, total_bs)
         values ($1, 'HACK-000001', 'Intruso', '584141234567', 'pickup', 1, 100, 'oficial', now(), 100)`,
        [NEGOCIO_A]
      )
    ).rejects.toThrow(/row-level security/)
  })

  it('no puede escribir rates', async () => {
    await comoAnon(db)
    await expect(
      db.query("insert into public.rates (source, value, source_updated_at) values ('oficial', 1, now())")
    ).rejects.toThrow(/row-level security/)
  })
})

describe('RLS: cross-tenant (usuario A vs negocio B)', () => {
  it('A ve sus productos inactivos, pero no los inactivos de B', async () => {
    await comoUsuario(db, USUARIO_A)
    expect(await contar('products', `where id = '${PRODUCTO_A_INACTIVO}'`)).toBe(1)
    expect(await contar('products', `where id = '${PRODUCTO_B_INACTIVO}'`)).toBe(0)
    expect(await contar('products', `where id = '${PRODUCTO_B1}'`)).toBe(1)
  })

  it('A no puede actualizar ni borrar productos de B', async () => {
    await comoUsuario(db, USUARIO_A)
    const upd = await db.query('update public.products set name = $1 where business_id = $2', ['hack', NEGOCIO_B])
    expect(upd.affectedRows).toBe(0)
    const del = await db.query('delete from public.products where business_id = $1', [NEGOCIO_B])
    expect(del.affectedRows).toBe(0)
  })

  it('A no puede insertar productos en B', async () => {
    await comoUsuario(db, USUARIO_A)
    await expect(
      db.query(
        'insert into public.products (business_id, name, price_usd) values ($1, $2, 1)',
        [NEGOCIO_B, 'Producto intruso']
      )
    ).rejects.toThrow(/row-level security/)
  })

  it('A lee sus orders e items, pero no los de B', async () => {
    await comoUsuario(db, USUARIO_A)
    expect(await contar('orders')).toBe(1)
    expect(await contar('orders', `where business_id = '${NEGOCIO_B}'`)).toBe(0)
    const items = await db.query<{ business_id: string }>(
      `select o.business_id from public.order_items oi join public.orders o on o.id = oi.order_id`
    )
    expect(items.rows.length).toBe(1)
    expect(items.rows[0].business_id).toBe(NEGOCIO_A)
  })

  it('A no puede actualizar orders de B', async () => {
    await comoUsuario(db, USUARIO_A)
    const upd = await db.query("update public.orders set status = 'cancelado' where business_id = $1", [NEGOCIO_B])
    expect(upd.affectedRows).toBe(0)
  })

  it('A lee memberships de su negocio, no las de B', async () => {
    await comoUsuario(db, USUARIO_A)
    expect(await contar('memberships', `where business_id = '${NEGOCIO_B}'`)).toBe(0)
    expect(await contar('memberships', `where business_id = '${NEGOCIO_A}'`)).toBe(1)
  })

  it('A solo lee su propio perfil', async () => {
    await comoUsuario(db, USUARIO_A)
    expect(await contar('profiles')).toBe(1)
    expect(await contar('profiles', `where id = '${USUARIO_B}'`)).toBe(0)
  })

  it('A lee su negocio inactivo (miembro), anon no', async () => {
    await comoUsuario(db, USUARIO_A)
    expect(await contar('businesses', `where id = '${NEGOCIO_INACTIVO}'`)).toBe(1)
    await comoAnon(db)
    expect(await contar('businesses', `where id = '${NEGOCIO_INACTIVO}'`)).toBe(0)
  })
})
