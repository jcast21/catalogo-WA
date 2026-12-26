import type { Pedido } from '../features/admin/api'

const COLUMNAS = [
  'code',
  'created_at',
  'customer_name',
  'customer_phone',
  'status',
  'payment_method',
  'payment_reference',
  'delivery_type',
  'address',
  'total_usd',
  'rate_value',
  'rate_source',
  'total_bs'
] as const

function escapar(valor: unknown): string {
  const s = String(valor ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function pedidosACsv(pedidos: Pedido[]): string {
  const filas = pedidos.map((p) => COLUMNAS.map((c) => escapar(p[c])).join(','))
  return [COLUMNAS.join(','), ...filas].join('\r\n')
}

export function descargarCsv(nombre: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}
