import { getSupabase } from '../../lib/supabase'

export interface Negocio {
  id: string
  slug: string
  name: string
  whatsapp_phone: string
  telegram_chat_id: string | null
  rate_source: 'oficial' | 'paralelo' | 'manual'
  rate_manual: number | null
  theme_color: string | null
}

export interface Categoria {
  id: string
  name: string
  sort: number
}

export interface Producto {
  id: string
  business_id: string
  category_id: string | null
  name: string
  description: string | null
  price_usd: number
  image_path: string | null
  unit: string
  stock: number | null
  sort: number
}

export interface Tasa {
  value: number
  source: string
  fetchedAt: string
  stale: boolean
}

export interface Catalogo {
  categorias: Categoria[]
  productos: Producto[]
}

export interface NegocioEstado {
  negocio: Negocio
  catalogo: Catalogo
  tasa: Tasa
}

export async function obtenerNegocio(slug: string): Promise<Negocio> {
  const { data, error } = await getSupabase()
    .from('businesses')
    .select('id, slug, name, whatsapp_phone, telegram_chat_id, rate_source, rate_manual, theme_color')
    .eq('slug', slug)
    .eq('is_active', true)
    .single()
  if (error || !data) throw new Error('Negocio no encontrado o no disponible')
  return data as Negocio
}

export async function obtenerCatalogo(businessId: string): Promise<Catalogo> {
  const supabase = getSupabase()
  const [cats, prods] = await Promise.all([
    supabase.from('categories').select('id, name, sort').eq('business_id', businessId).order('sort'),
    supabase
      .from('products')
      .select('id, business_id, category_id, name, description, price_usd, image_path, unit, stock, sort')
      .eq('business_id', businessId)
      .eq('is_active', true)
      .order('sort')
  ])
  if (cats.error) throw new Error('No se pudieron cargar las categorías')
  if (prods.error) throw new Error('No se pudieron cargar los productos')
  return { categorias: cats.data ?? [], productos: prods.data ?? [] }
}

export async function obtenerTasa(negocio: Negocio): Promise<Tasa> {
  if (negocio.rate_source === 'manual') {
    if (negocio.rate_manual == null || Number(negocio.rate_manual) <= 0) {
      throw new Error('Este negocio no tiene tasa manual configurada')
    }
    return { value: Number(negocio.rate_manual), source: 'manual', fetchedAt: new Date().toISOString(), stale: false }
  }
  const { data, error } = await getSupabase()
    .from('rates')
    .select('value, source, fetched_at')
    .eq('source', negocio.rate_source)
    .order('fetched_at', { ascending: false })
    .limit(1)
    .single()
  if (error || !data) throw new Error('No hay tasa disponible en este momento')
  const fetchedAt = String(data.fetched_at)
  const stale = Date.now() - new Date(fetchedAt).getTime() > 24 * 60 * 60 * 1000
  return { value: Number(data.value), source: String(data.source), fetchedAt, stale }
}

export async function listarNegocios(): Promise<Pick<Negocio, 'slug' | 'name' | 'theme_color'>[]> {
  const { data, error } = await getSupabase()
    .from('businesses')
    .select('slug, name, theme_color')
    .eq('is_active', true)
    .order('name')
  if (error) throw new Error('No se pudieron cargar los negocios')
  return data ?? []
}

export function urlImagen(path: string): string {
  return getSupabase().storage.from('product-images').getPublicUrl(path).data.publicUrl
}
