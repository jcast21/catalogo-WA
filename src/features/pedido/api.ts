import { getSupabase } from '../../lib/supabase'
import type { Checkout } from '../carrito/schema'

export interface PedidoCreado {
  code: string
  total_usd: number
  total_bs: number
  rate_value: number
  rate_source: string
  rate_fetched_at: string
  rate_stale: boolean
  whatsapp_url: string
}

export interface EstadoPedido {
  code: string
  status: 'nuevo' | 'confirmado' | 'pagado' | 'entregado' | 'cancelado'
  total_usd: number
  total_bs: number
  rate_value: number
  rate_source: string
  rate_fetched_at: string
  created_at: string
}

export async function crearPedido(slug: string, payload: Checkout): Promise<PedidoCreado> {
  const { data, error } = await getSupabase().rpc('create_order', { p_slug: slug, p_payload: payload })
  if (error) throw new Error(error.message)
  return data as PedidoCreado
}

export async function obtenerEstadoPedido(code: string, last4: string): Promise<EstadoPedido> {
  const { data, error } = await getSupabase().rpc('get_order_status', { p_code: code, p_phone_last4: last4 })
  if (error) throw new Error('Pedido no encontrado: verifica el código y los últimos 4 del teléfono')
  return data as EstadoPedido
}
