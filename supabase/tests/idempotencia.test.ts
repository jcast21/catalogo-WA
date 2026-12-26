import type { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { archivosMigracion, crearDb } from './helpers/db'

let db: PGlite
const raiz = process.cwd()

beforeAll(async () => {
  db = await crearDb()
}, 120000)

afterAll(async () => {
  await db.close()
})

describe('Idempotencia de migraciones y seed', () => {
  it('aplica las migraciones por segunda vez sin error', async () => {
    for (const archivo of archivosMigracion()) {
      const sql = readFileSync(join(raiz, 'supabase', 'migrations', archivo), 'utf8')
      await expect(db.exec(sql)).resolves.toBeDefined()
    }
  })

  it('aplica el seed por segunda vez sin duplicar datos', async () => {
    const seed = readFileSync(join(raiz, 'supabase', 'seed.sql'), 'utf8')
    await db.exec(seed)
    const negocios = await db.query<{ n: string }>('select count(*)::text as n from public.businesses')
    const productos = await db.query<{ n: string }>('select count(*)::text as n from public.products')
    const tasas = await db.query<{ n: string }>('select count(*)::text as n from public.rates')
    expect(Number(negocios.rows[0].n)).toBe(2)
    expect(Number(productos.rows[0].n)).toBe(16)
    expect(Number(tasas.rows[0].n)).toBe(2)
  })
})
