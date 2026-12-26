import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOnline } from '../lib/conexion'
import { db, encolarPedido, guardarCarrito, guardarCatalogo, leerCarrito, leerCatalogoCache, listarPendientes } from '../lib/db'
import { procesarOutbox } from '../lib/outbox'
import { catalogoDemo, negocioDemo, tasaDemo } from './fixtures'

beforeEach(async () => {
  await db.catalogo.clear()
  await db.carrito.clear()
  await db.outbox.clear()
})

describe('Dexie: cache de catálogo y carrito', () => {
  it('guarda y lee el catálogo por slug con timestamp', async () => {
    await guardarCatalogo('demo', negocioDemo, catalogoDemo, tasaDemo)
    const cache = await leerCatalogoCache('demo')
    expect(cache?.negocio.name).toBe('Bodega Demo')
    expect(cache?.catalogo.productos).toHaveLength(3)
    expect(cache?.timestamp).toBeGreaterThan(0)
    expect(await leerCatalogoCache('otro')).toBeUndefined()
  })

  it('guarda y lee el carrito por slug', async () => {
    const items = [{ productId: 'aaaaaaaa-0000-0000-0000-000000000001', qty: 2, name: 'Harina', priceUsd: 1.5 }]
    await guardarCarrito('demo', items)
    expect(await leerCarrito('demo')).toEqual(items)
    expect(await leerCarrito('vacio')).toEqual([])
  })
})

describe('Outbox offline (D-01)', () => {
  it('encola pedidos pendientes', async () => {
    await encolarPedido('demo', { items: [] })
    const pendientes = await listarPendientes()
    expect(pendientes).toHaveLength(1)
    expect(pendientes[0].estado).toBe('pendiente')
  })

  it('al reconectar envía lo pendiente y vacía el carrito de ese slug', async () => {
    await guardarCarrito('demo', [{ productId: 'aaaaaaaa-0000-0000-0000-000000000001', qty: 1, name: 'Harina', priceUsd: 1.5 }])
    await encolarPedido('demo', { items: [{ product_id: 'x', qty: 1 }] })
    const enviar = vi.fn(async () => ({ code: 'BODE-XYZ' }))
    const r = await procesarOutbox(enviar)
    expect(r.enviados).toBe(1)
    expect(r.errores).toBe(0)
    expect(enviar).toHaveBeenCalledWith('demo', { items: [{ product_id: 'x', qty: 1 }] })
    expect(await leerCarrito('demo')).toEqual([])
    expect(await listarPendientes()).toHaveLength(0)
  })

  it('si el envío falla por stock, marca error y CONSERVA el carrito', async () => {
    const items = [{ productId: 'aaaaaaaa-0000-0000-0000-000000000001', qty: 5, name: 'Harina', priceUsd: 1.5 }]
    await guardarCarrito('demo', items)
    await encolarPedido('demo', { items: [] })
    const enviar = vi.fn(async () => { throw new Error('solo quedan 2 de Harina PAN 1 kg') })
    const r = await procesarOutbox(enviar)
    expect(r.enviados).toBe(0)
    expect(r.errores).toBe(1)
    expect(r.detalle[0].estado).toBe('error')
    expect(await leerCarrito('demo')).toEqual(items)
    const pendientes = await db.outbox.toArray()
    expect(pendientes[0].estado).toBe('error')
    expect(pendientes[0].error).toContain('solo quedan 2')
  })
})

describe('useOnline', () => {
  it('refleja los eventos online/offline', () => {
    const { result } = renderHook(() => useOnline())
    expect(result.current).toBe(true)
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(result.current).toBe(false)
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(result.current).toBe(true)
  })
})
