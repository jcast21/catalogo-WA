import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Producto } from '../catalogo/api'
import { guardarCarrito, leerCarrito } from '../../lib/db'
import { CartContext, MAX_ITEMS, MAX_QTY, type CartState } from './context'
import { type ItemCarrito } from './schema'

// El carrito guarda un snapshot para pintar; al montar se reconcilia con el catálogo vigente
// (precios y nombres actuales, fuera lo que ya no existe). El servidor recalcula al pedir.
function reconciliar(guardados: ItemCarrito[], productos: Producto[]): ItemCarrito[] {
  const porId = new Map(productos.map((p) => [p.id, p]))
  const resultado: ItemCarrito[] = []
  for (const item of guardados) {
    const p = porId.get(item.productId)
    if (!p) continue
    resultado.push({ ...item, name: p.name, priceUsd: Number(p.price_usd), qty: Math.min(item.qty, MAX_QTY) })
  }
  return resultado.slice(0, MAX_ITEMS)
}

export function CartProvider({ slug, productos, children }: { slug: string; productos: Producto[]; children: ReactNode }) {
  const [items, setItems] = useState<ItemCarrito[]>([])
  const [aviso, setAviso] = useState<string | null>(null)
  const [cargado, setCargado] = useState(false)

  useEffect(() => {
    let activo = true
    leerCarrito(slug).then((guardados) => {
      if (!activo) return
      setItems(reconciliar(guardados, productos))
      setCargado(true)
    })
    return () => {
      activo = false
    }
  }, [slug, productos])

  useEffect(() => {
    if (cargado) void guardarCarrito(slug, items)
  }, [slug, items, cargado])

  // Al sincronizar el outbox (reconexión), recarga el carrito de este slug por si se vació o quedó en error.
  useEffect(() => {
    const alSincronizar = (e: Event) => {
      const detalle = (e as CustomEvent<{ slug: string }[]>).detail
      if (detalle.some((d) => d.slug === slug)) {
        leerCarrito(slug).then((g) => setItems(reconciliar(g, productos)))
      }
    }
    window.addEventListener('catalogo-ve:outbox', alSincronizar)
    return () => window.removeEventListener('catalogo-ve:outbox', alSincronizar)
  }, [slug, productos])

  const valor = useMemo<CartState>(() => {
    const agregar: CartState['agregar'] = (producto) => {
      setAviso(null)
      setItems((prev) => {
        const existente = prev.find((i) => i.productId === producto.id)
        if (existente) {
          if (existente.qty >= MAX_QTY) {
            setAviso(`Máximo ${MAX_QTY} unidades por producto`)
            return prev
          }
          return prev.map((i) => (i.productId === producto.id ? { ...i, qty: i.qty + 1 } : i))
        }
        if (prev.length >= MAX_ITEMS) {
          setAviso(`Máximo ${MAX_ITEMS} productos distintos por pedido`)
          return prev
        }
        return [...prev, { productId: producto.id, qty: 1, name: producto.name, priceUsd: Number(producto.price_usd) }]
      })
    }
    const cambiarQty = (productId: string, qty: number) => {
      setAviso(null)
      const ajustada = Math.max(1, Math.min(MAX_QTY, Math.floor(qty) || 1))
      setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, qty: ajustada } : i)))
    }
    const quitar = (productId: string) => {
      setAviso(null)
      setItems((prev) => prev.filter((i) => i.productId !== productId))
    }
    const vaciar = () => {
      setAviso(null)
      setItems([])
    }
    return {
      items,
      aviso,
      agregar,
      cambiarQty,
      quitar,
      vaciar,
      totalUsd: items.reduce((a, i) => a + i.priceUsd * i.qty, 0),
      unidades: items.reduce((a, i) => a + i.qty, 0)
    }
  }, [items, aviso])

  return (
    <CartContext.Provider value={valor}>
      {cargado && <span data-testid="carrito-cargado" />}
      {children}
    </CartContext.Provider>
  )
}
