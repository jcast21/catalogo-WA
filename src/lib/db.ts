import Dexie, { type Table } from 'dexie'
import type { Catalogo, Negocio, Tasa } from '../features/catalogo/api'
import type { ItemCarrito } from '../features/carrito/schema'

export interface CacheCatalogo {
  slug: string
  negocio: Negocio
  catalogo: Catalogo
  tasa: Tasa
  timestamp: number
}

export interface CarritoGuardado {
  slug: string
  items: ItemCarrito[]
}

export type EstadoOutbox = 'pendiente' | 'enviado' | 'error'

export interface PedidoOutbox {
  id?: number
  slug: string
  payload: unknown
  estado: EstadoOutbox
  error?: string
  creado: number
}

class CatalogoDB extends Dexie {
  catalogo!: Table<CacheCatalogo, string>
  carrito!: Table<CarritoGuardado, string>
  outbox!: Table<PedidoOutbox, number>

  constructor() {
    super('catalogo-ve')
    this.version(1).stores({
      catalogo: 'slug',
      carrito: 'slug',
      outbox: '++id, slug, estado'
    })
  }
}

export const db = new CatalogoDB()

export async function guardarCatalogo(slug: string, negocio: Negocio, catalogo: Catalogo, tasa: Tasa): Promise<void> {
  await db.catalogo.put({ slug, negocio, catalogo, tasa, timestamp: Date.now() })
}

export async function leerCatalogoCache(slug: string): Promise<CacheCatalogo | undefined> {
  return await db.catalogo.get(slug)
}

export async function guardarCarrito(slug: string, items: ItemCarrito[]): Promise<void> {
  await db.carrito.put({ slug, items })
}

export async function leerCarrito(slug: string): Promise<ItemCarrito[]> {
  return (await db.carrito.get(slug))?.items ?? []
}

export async function encolarPedido(slug: string, payload: unknown): Promise<number> {
  return await db.outbox.add({ slug, payload, estado: 'pendiente', creado: Date.now() })
}

export async function listarPendientes(): Promise<PedidoOutbox[]> {
  return await db.outbox.where('estado').equals('pendiente').toArray()
}

export async function marcarOutbox(id: number, estado: EstadoOutbox, error?: string): Promise<void> {
  await db.outbox.update(id, error === undefined ? { estado } : { estado, error })
}
