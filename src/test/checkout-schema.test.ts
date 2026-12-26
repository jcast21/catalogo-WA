import { describe, expect, it } from 'vitest'
import { checkoutSchema } from '../features/carrito/schema'
import { productosDemo } from './fixtures'

const base = {
  customer_name: 'María Pérez',
  customer_phone: '04141234567',
  delivery_type: 'pickup' as const,
  items: [{ product_id: productosDemo[0].id, qty: 2 }]
}

describe('Schema zod de checkout', () => {
  it('acepta un pickup válido', () => {
    expect(checkoutSchema.safeParse(base).success).toBe(true)
  })

  it('acepta delivery con dirección y teléfono 58', () => {
    const r = checkoutSchema.safeParse({
      ...base,
      customer_phone: '584141234567',
      delivery_type: 'delivery',
      address: 'Av. Bolívar, casa 5'
    })
    expect(r.success).toBe(true)
  })

  it('rechaza nombre corto o largo', () => {
    expect(checkoutSchema.safeParse({ ...base, customer_name: 'X' }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, customer_name: 'a'.repeat(81) }).success).toBe(false)
  })

  it('rechaza teléfono que no es VE', () => {
    expect(checkoutSchema.safeParse({ ...base, customer_phone: '12345' }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, customer_phone: '0414123456' }).success).toBe(false)
  })

  it('rechaza delivery sin dirección', () => {
    const r = checkoutSchema.safeParse({ ...base, delivery_type: 'delivery' })
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error.issues.some((i) => i.path[0] === 'address')).toBe(true)
    }
  })

  it('rechaza items vacío o más de 30', () => {
    expect(checkoutSchema.safeParse({ ...base, items: [] }).success).toBe(false)
    const muchos = Array.from({ length: 31 }, () => ({ product_id: productosDemo[0].id, qty: 1 }))
    expect(checkoutSchema.safeParse({ ...base, items: muchos }).success).toBe(false)
  })

  it('rechaza qty fuera de 1..99', () => {
    expect(checkoutSchema.safeParse({ ...base, items: [{ product_id: productosDemo[0].id, qty: 0 }] }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, items: [{ product_id: productosDemo[0].id, qty: 100 }] }).success).toBe(false)
  })
})
