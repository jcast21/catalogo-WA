import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { obtenerCatalogo, obtenerNegocio, obtenerTasa } from '../features/catalogo/api'
import { crearPedido } from '../features/pedido/api'
import { db, guardarCarrito } from '../lib/db'
import { catalogoDemo, negocioDemo, pedidoCreadoDemo, productosDemo, tasaDemo } from './fixtures'

vi.mock('../features/catalogo/api', () => ({
  obtenerNegocio: vi.fn(),
  obtenerCatalogo: vi.fn(),
  obtenerTasa: vi.fn(),
  listarNegocios: vi.fn(),
  urlImagen: vi.fn((p: string) => `https://ejemplo.test/${p}`)
}))

vi.mock('../features/pedido/api', () => ({
  crearPedido: vi.fn(),
  obtenerEstadoPedido: vi.fn()
}))

function renderEn(ruta: string) {
  window.history.pushState({}, '', ruta)
  return render(<App />)
}

async function sembrarCarrito() {
  await guardarCarrito('demo', [{ productId: productosDemo[0].id, qty: 2, name: 'Nombre viejo', priceUsd: 0.01 }])
}

async function llenarYEnviar() {
  fireEvent.change(await screen.findByLabelText('Nombre *'), { target: { value: 'María Pérez' } })
  fireEvent.change(screen.getByLabelText('Teléfono (Venezuela) *'), { target: { value: '04141234567' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
}

beforeEach(async () => {
  vi.clearAllMocks()
  await db.catalogo.clear()
  await db.carrito.clear()
  await db.outbox.clear()
  vi.mocked(obtenerNegocio).mockResolvedValue(negocioDemo)
  vi.mocked(obtenerCatalogo).mockResolvedValue(catalogoDemo)
  vi.mocked(obtenerTasa).mockResolvedValue(tasaDemo)
  vi.mocked(crearPedido).mockResolvedValue(pedidoCreadoDemo)
})

describe('Checkout /b/:slug/carrito', () => {
  it('envía el payload sin precios y muestra la confirmación con wa.me y seguimiento', async () => {
    await sembrarCarrito()
    renderEn('/b/demo/carrito')
    await llenarYEnviar()
    expect(await screen.findByText('¡Pedido creado!')).toBeInTheDocument()
    expect(crearPedido).toHaveBeenCalledTimes(1)
    const [slug, payload] = vi.mocked(crearPedido).mock.calls[0]
    expect(slug).toBe('demo')
    expect(payload.items).toEqual([{ product_id: productosDemo[0].id, qty: 2 }])
    expect(JSON.stringify(payload)).not.toMatch(/price|total/i)
    const wa = screen.getByRole('link', { name: 'Enviar por WhatsApp' })
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/584141234567\?text=/)
    expect(screen.getByText('BODE-ABC234')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /pedido\/BODE-ABC234/ })).toBeInTheDocument()
  })

  it('copiar mensaje cae back a textarea cuando no hay clipboard', async () => {
    await sembrarCarrito()
    renderEn('/b/demo/carrito')
    await llenarYEnviar()
    await screen.findByText('¡Pedido creado!')
    fireEvent.click(screen.getByRole('button', { name: 'Copiar mensaje' }))
    const area = await screen.findByLabelText('Mensaje del pedido para copiar manualmente')
    expect((area as HTMLTextAreaElement).value).toContain('Pedido BODE-ABC234')
  })

  it('muestra errores zod y no llama al RPC con formulario inválido', async () => {
    await sembrarCarrito()
    renderEn('/b/demo/carrito')
    await screen.findByLabelText('Nombre *')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByText('El nombre debe tener al menos 2 caracteres')).toBeInTheDocument()
    expect(screen.getByText(/Teléfono VE inválido/)).toBeInTheDocument()
    expect(crearPedido).not.toHaveBeenCalled()
  })

  it('muestra el error del servidor si el RPC rechaza (anti-spam)', async () => {
    vi.mocked(crearPedido).mockRejectedValue(new Error('demasiados pedidos recientes: espere unos minutos'))
    await sembrarCarrito()
    renderEn('/b/demo/carrito')
    await llenarYEnviar()
    expect(await screen.findByRole('alert')).toHaveTextContent('demasiados pedidos recientes')
  })
})

describe('Re-chequeo de stock al entrar al carrito (D-01)', () => {
  function catalogoConStock(stock: number | null) {
    return {
      ...catalogoDemo,
      productos: catalogoDemo.productos.map((p) => (p.id === productosDemo[0].id ? { ...p, stock } : p))
    }
  }

  it('avisa "Solo quedan N" y bloquea el envío si la cantidad supera el stock', async () => {
    vi.mocked(obtenerCatalogo).mockResolvedValue(catalogoConStock(2))
    await guardarCarrito('demo', [{ productId: productosDemo[0].id, qty: 5, name: 'Harina PAN 1 kg', priceUsd: 1.5 }])
    renderEn('/b/demo/carrito')
    expect(await screen.findByText('Solo quedan 2 de Harina PAN 1 kg')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirmar pedido' })).toBeDisabled()
    expect(crearPedido).not.toHaveBeenCalled()
  })

  it('avisa "Agotado" cuando el producto del carrito tiene stock 0', async () => {
    vi.mocked(obtenerCatalogo).mockResolvedValue(catalogoConStock(0))
    await sembrarCarrito()
    renderEn('/b/demo/carrito')
    expect(await screen.findByText('Agotado: Harina PAN 1 kg')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirmar pedido' })).toBeDisabled()
  })
})
