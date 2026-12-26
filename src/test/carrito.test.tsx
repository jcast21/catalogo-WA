import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CartProvider } from '../features/carrito/CartProvider'
import { useCart } from '../features/carrito/context'
import type { Producto } from '../features/catalogo/api'
import { db, guardarCarrito } from '../lib/db'
import { productosDemo } from './fixtures'

const p1 = productosDemo[0]

function Consumidor() {
  const cart = useCart()
  return (
    <div>
      <span data-testid="total">{cart.totalUsd}</span>
      <span data-testid="unidades">{cart.unidades}</span>
      <span data-testid="aviso">{cart.aviso ?? ''}</span>
      <span data-testid="items">{cart.items.map((i) => `${i.name} x${i.qty}`).join('; ')}</span>
      <button onClick={() => cart.agregar(p1)}>add</button>
      <button onClick={() => cart.cambiarQty(p1.id, 50)}>qty50</button>
      <button onClick={() => cart.cambiarQty(p1.id, 500)}>qty500</button>
      <button onClick={() => cart.quitar(p1.id)}>quitar</button>
      <button onClick={() => cart.vaciar()}>vaciar</button>
    </div>
  )
}

function montar(productos: Producto[] = productosDemo) {
  return render(
    <CartProvider slug="demo" productos={productos}>
      <Consumidor />
    </CartProvider>
  )
}

const esperarCarga = () => screen.findByTestId('carrito-cargado')

beforeEach(async () => {
  await db.catalogo.clear()
  await db.carrito.clear()
  await db.outbox.clear()
})

describe('Carrito (CartProvider + Dexie)', () => {
  it('agrega productos y acumula cantidades y total', async () => {
    montar()
    await esperarCarga()
    fireEvent.click(screen.getByText('add'))
    fireEvent.click(screen.getByText('add'))
    expect(screen.getByTestId('unidades').textContent).toBe('2')
    expect(screen.getByTestId('total').textContent).toBe('3')
    expect(screen.getByTestId('items').textContent).toContain('Harina PAN 1 kg x2')
  })

  it('limita la cantidad a 99', async () => {
    montar()
    await esperarCarga()
    fireEvent.click(screen.getByText('add'))
    fireEvent.click(screen.getByText('qty500'))
    expect(screen.getByTestId('items').textContent).toContain('x99')
  })

  it('quita y vacía', async () => {
    montar()
    await esperarCarga()
    fireEvent.click(screen.getByText('add'))
    fireEvent.click(screen.getByText('quitar'))
    expect(screen.getByTestId('items').textContent).toBe('')
    fireEvent.click(screen.getByText('add'))
    fireEvent.click(screen.getByText('vaciar'))
    expect(screen.getByTestId('unidades').textContent).toBe('0')
  })

  it('persiste entre montajes (Dexie)', async () => {
    const vista = montar()
    await esperarCarga()
    fireEvent.click(screen.getByText('add'))
    await screen.findByText('Harina PAN 1 kg x1')
    vista.unmount()
    montar()
    await esperarCarga()
    expect(screen.getByTestId('items').textContent).toContain('Harina PAN 1 kg x1')
  })

  it('reconcilia con el catálogo: actualiza precio y descarta productos inexistentes', async () => {
    await guardarCarrito('demo', [
      { productId: p1.id, qty: 2, name: 'Nombre viejo', priceUsd: 0.01 },
      { productId: 'aaaaaaaa-0000-0000-0000-0000000000ff', qty: 1, name: 'Ya no existe', priceUsd: 5 }
    ])
    montar()
    await esperarCarga()
    expect(screen.getByTestId('items').textContent).toBe('Harina PAN 1 kg x2')
    expect(screen.getByTestId('total').textContent).toBe('3')
  })

  it('avisa al llegar a 30 productos distintos', async () => {
    const muchos: Producto[] = Array.from({ length: 31 }, (_, i) => ({
      ...p1,
      id: `aaaaaaaa-0000-0000-0000-${String(i + 1).padStart(12, '0')}`,
      name: `Producto ${i + 1}`
    }))
    await guardarCarrito('demo', muchos.slice(0, 30).map((p) => ({ productId: p.id, qty: 1, name: p.name, priceUsd: 1 })))
    render(
      <CartProvider slug="demo" productos={muchos}>
        <Consumidor31 producto={muchos[30]} />
      </CartProvider>
    )
    await esperarCarga()
    fireEvent.click(screen.getByText('add31'))
    expect(screen.getByTestId('aviso').textContent).toContain('Máximo 30')
    expect(screen.getByTestId('unidades').textContent).toBe('30')
  })
})

function Consumidor31({ producto }: { producto: Producto }) {
  const cart = useCart()
  return (
    <div>
      <span data-testid="aviso">{cart.aviso ?? ''}</span>
      <span data-testid="unidades">{cart.unidades}</span>
      <button onClick={() => cart.agregar(producto)}>add31</button>
    </div>
  )
}
