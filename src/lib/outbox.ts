import { guardarCarrito, listarPendientes, marcarOutbox } from './db'

export interface DetalleSync {
  slug: string
  estado: 'enviado' | 'error'
  error?: string
}

export interface ResultadoSync {
  enviados: number
  errores: number
  detalle: DetalleSync[]
}

// Procesa los pedidos encolados offline. Al confirmar uno, vacía el carrito de ese slug;
// si falla (p. ej. stock, D-01), marca error y CONSERVA el carrito. Notifica a la UI por evento.
export async function procesarOutbox(enviar: (slug: string, payload: unknown) => Promise<unknown>): Promise<ResultadoSync> {
  const pendientes = await listarPendientes()
  const detalle: DetalleSync[] = []
  let enviados = 0
  let errores = 0
  for (const p of pendientes) {
    try {
      await enviar(p.slug, p.payload)
      await marcarOutbox(p.id!, 'enviado')
      await guardarCarrito(p.slug, [])
      enviados++
      detalle.push({ slug: p.slug, estado: 'enviado' })
    } catch (e) {
      const error = e instanceof Error ? e.message : 'error desconocido'
      await marcarOutbox(p.id!, 'error', error)
      errores++
      detalle.push({ slug: p.slug, estado: 'error', error })
    }
  }
  if (typeof window !== 'undefined' && detalle.length > 0) {
    window.dispatchEvent(new CustomEvent('catalogo-ve:outbox', { detail: detalle }))
  }
  return { enviados, errores, detalle }
}
