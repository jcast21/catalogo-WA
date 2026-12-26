import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { NEGOCIO_A, NEGOCIO_B, USUARIO_A, USUARIO_B, comoAdmin, comoAnon, comoUsuario, crearDb, crearMembresia, crearUsuario } from './helpers/db'

let db: PGlite

async function contar(donde = ''): Promise<number> {
  const r = await db.query<{ n: string }>(`select count(*)::text as n from public.notify_log ${donde}`)
  return Number(r.rows[0].n)
}

beforeAll(async () => {
  db = await crearDb()
  await crearUsuario(db, USUARIO_A, 'a@ejemplo.com')
  await crearUsuario(db, USUARIO_B, 'b@ejemplo.com')
  await crearMembresia(db, NEGOCIO_A, USUARIO_A, 'owner')
  await crearMembresia(db, NEGOCIO_B, USUARIO_B, 'owner')
  await comoAdmin(db)
  await db.query(
    'insert into public.notify_log (business_id, error) values ($1, $2), ($3, $4)',
    [NEGOCIO_A, 'fallo A', NEGOCIO_B, 'fallo B']
  )
}, 120000)

afterAll(async () => {
  await db.close()
})

describe('RLS: notify_log (F5)', () => {
  it('anon no lee notify_log', async () => {
    await comoAnon(db)
    expect(await contar()).toBe(0)
  })

  it('miembro A lee solo los fallos de su negocio', async () => {
    await comoUsuario(db, USUARIO_A)
    expect(await contar()).toBe(1)
    expect(await contar(`where business_id = '${NEGOCIO_B}'`)).toBe(0)
  })

  it('authenticated no puede insertar (solo service_role)', async () => {
    await comoUsuario(db, USUARIO_A)
    await expect(
      db.query('insert into public.notify_log (business_id, error) values ($1, $2)', [NEGOCIO_A, 'intruso'])
    ).rejects.toThrow(/row-level security/)
  })

  it('service_role puede insertar (bypass RLS)', async () => {
    await comoAdmin(db)
    await db.exec('set role service_role')
    await db.query('insert into public.notify_log (business_id, error) values ($1, $2)', [NEGOCIO_A, 'via service'])
    await comoAdmin(db)
    expect(await contar(`where business_id = '${NEGOCIO_A}'`)).toBe(2)
  })
})
