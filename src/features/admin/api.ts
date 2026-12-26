import { getSupabase } from '../../lib/supabase'
import type { Categoria, Negocio, Producto } from '../catalogo/api'

export { urlImagen } from '../catalogo/api'

export type EstadoPedido = 'nuevo' | 'confirmado' | 'pagado' | 'entregado' | 'cancelado'

export const ESTADOS: EstadoPedido[] = ['nuevo', 'confirmado', 'pagado', 'entregado', 'cancelado']
export const METODOS_PAGO = ['pago_movil', 'efectivo_usd', 'zelle', 'usdt', 'zinli'] as const

export interface Pedido {
  id: string
  code: string
  customer_name: string
  customer_phone: string
  customer_note: string | null
  delivery_type: 'pickup' | 'delivery'
  address: string | null
  total_usd: number
  rate_value: number
  rate_source: string
  rate_fetched_at: string
  total_bs: number
  status: EstadoPedido
  payment_method: string | null
  payment_reference: string | null
  paid_at: string | null
  created_at: string
}

export interface ProductoAdmin extends Producto {
  is_active: boolean
}

export function mensajeError(error: { code?: string; message: string }): string {
  if (error.code === '23505') return 'Esa referencia de pago ya fue usada en otro pedido de este negocio'
  return error.message
}

export async function obtenerNegocioAdmin(slug: string): Promise<Negocio> {
  const { data, error } = await getSupabase()
    .from('businesses')
    .select('id, slug, name, whatsapp_phone, telegram_chat_id, rate_source, rate_manual, theme_color')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error('No se pudo cargar el negocio')
  if (!data) throw new Error('Negocio no encontrado o sin acceso')
  return data as Negocio
}

export async function verificarMembresia(businessId: string, userId: string): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from('memberships')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error('No se pudo verificar tu acceso a este negocio')
  return !!data
}

export async function listarPedidos(businessId: string): Promise<Pedido[]> {
  const { data, error } = await getSupabase()
    .from('orders')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
  if (error) throw new Error('No se pudieron cargar los pedidos')
  return (data ?? []) as Pedido[]
}

export async function cambiarEstado(pedidoId: string, status: EstadoPedido): Promise<void> {
  const { error } = await getSupabase().from('orders').update({ status }).eq('id', pedidoId)
  if (error) throw new Error(mensajeError(error))
}

export async function marcarPagado(pedidoId: string, metodo: string, referencia: string): Promise<void> {
  const { error } = await getSupabase()
    .from('orders')
    .update({ status: 'pagado', payment_method: metodo, payment_reference: referencia, paid_at: new Date().toISOString() })
    .eq('id', pedidoId)
  if (error) throw new Error(mensajeError(error))
}

export async function listarProductosAdmin(businessId: string): Promise<ProductoAdmin[]> {
  const { data, error } = await getSupabase()
    .from('products')
    .select('*')
    .eq('business_id', businessId)
    .order('sort')
  if (error) throw new Error('No se pudieron cargar los productos')
  return (data ?? []) as ProductoAdmin[]
}

export interface ValoresProducto {
  id?: string
  name: string
  description: string | null
  price_usd: number
  category_id: string | null
  unit: string
  stock: number | null
  is_active: boolean
  sort: number
  image_path: string | null
}

export async function guardarProducto(businessId: string, valores: ValoresProducto): Promise<void> {
  const supabase = getSupabase()
  const fila = { ...valores, business_id: businessId, updated_at: new Date().toISOString() }
  const { error } = valores.id
    ? await supabase.from('products').update(fila).eq('id', valores.id)
    : await supabase.from('products').insert(fila)
  if (error) throw new Error(mensajeError(error))
}

export async function eliminarProducto(productoId: string): Promise<void> {
  const { error } = await getSupabase().from('products').delete().eq('id', productoId)
  if (error) throw new Error(mensajeError(error))
}

export async function listarCategoriasAdmin(businessId: string): Promise<Categoria[]> {
  const { data, error } = await getSupabase()
    .from('categories')
    .select('id, name, sort')
    .eq('business_id', businessId)
    .order('sort')
  if (error) throw new Error('No se pudieron cargar las categorías')
  return (data ?? []) as Categoria[]
}

export async function guardarCategoria(businessId: string, valores: { id?: string; name: string; sort: number }): Promise<void> {
  const supabase = getSupabase()
  const fila = { name: valores.name, sort: valores.sort, business_id: businessId }
  const { error } = valores.id
    ? await supabase.from('categories').update(fila).eq('id', valores.id)
    : await supabase.from('categories').insert(fila)
  if (error) throw new Error(mensajeError(error))
}

export async function eliminarCategoria(categoriaId: string): Promise<void> {
  const { error } = await getSupabase().from('categories').delete().eq('id', categoriaId)
  if (error) throw new Error(mensajeError(error))
}

export interface ValoresAjustes {
  name: string
  whatsapp_phone: string
  telegram_chat_id: string | null
  theme_color: string | null
  rate_source: 'oficial' | 'paralelo' | 'manual'
  rate_manual: number | null
}

export async function guardarAjustes(businessId: string, valores: ValoresAjustes): Promise<void> {
  const { error } = await getSupabase().from('businesses').update(valores).eq('id', businessId)
  if (error) throw new Error(mensajeError(error))
}

export async function subirImagen(businessId: string, blob: Blob): Promise<string> {
  const path = `${businessId}/${crypto.randomUUID()}.webp`
  const { error } = await getSupabase()
    .storage.from('product-images')
    .upload(path, blob, { contentType: 'image/webp' })
  if (error) throw new Error(`No se pudo subir la imagen: ${error.message}`)
  return path
}

export async function borrarImagen(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from('product-images').remove([path])
  if (error) throw new Error(`No se pudo borrar la imagen: ${error.message}`)
}
