import { describe, expect, it } from 'vitest'
import { pedidosACsv } from '../lib/csv'
import type { Pedido } from '../features/admin/api'

const base: Pedido = {
  id: 'p-1',
  code: 'BODE-000001',
  customer_name: 'Ana Pérez',
  customer_phone: '584141234567',
  customer_note: null,
  delivery_type: 'pickup',
  address: null,
  total_usd: 3,
  rate_value: 100,
  rate_source: 'oficial',
  rate_fetched_at: '2026-12-25T14:00:00Z',
  total_bs: 300,
  status: 'nuevo',
  payment_method: null,
  payment_reference: null,
  paid_at: null,
  created_at: '2026-12-25T14:05:00Z'
}

const CABECERA =
  'code,created_at,customer_name,customer_phone,status,payment_method,payment_reference,delivery_type,address,total_usd,rate_value,rate_source,total_bs'

describe('Export CSV de pedidos', () => {
  it('genera la cabecera y escapa comas, comillas y saltos de línea', () => {
    const csv = pedidosACsv([{ ...base, customer_name: 'Ana "La", Jefe', address: 'Calle 1\nCasa 2' }])
    const lineas = csv.split('\r\n')
    expect(lineas[0]).toBe(CABECERA)
    expect(lineas[1]).toContain('"Ana ""La"", Jefe"')
    expect(lineas[1]).toContain('"Calle 1\nCasa 2"')
  })

  it('con lista vacía produce solo la cabecera', () => {
    expect(pedidosACsv([])).toBe(CABECERA)
  })
})
