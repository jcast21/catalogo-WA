import { createContext, useContext } from 'react'
import type { ItemCarrito } from './schema'

export const MAX_ITEMS = 30
export const MAX_QTY = 99

export interface CartState {
  items: ItemCarrito[]
  aviso: string | null
  agregar: (producto: { id: string; name: string; price_usd: number }) => void
  cambiarQty: (productId: string, qty: number) => void
  quitar: (productId: string) => void
  vaciar: () => void
  totalUsd: number
  unidades: number
}

export const CartContext = createContext<CartState | null>(null)

export function useCart(): CartState {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart debe usarse dentro de CartProvider')
  return ctx
}
