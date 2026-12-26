import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { OfflineBanner } from '../components/OfflineBanner'
import { obtenerCatalogo, obtenerNegocio, obtenerTasa } from '../features/catalogo/api'
import { crearPedido } from '../features/pedido/api'
import { db, guardarCarrito, guardarCatalogo, listarPendientes } from '../lib/db'
import { catalogoDemo, negocioDemo, productosDemo, tasaDemo } from './fixtures'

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

function ponerRed(conRed: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: conRed })
  window.dispatchEvent(new Event(conRed ? 'online' : 'offline'))
}

beforeEach(async () => {
  vi.clearAllMocks()
  await db.catalogo.clear()
  await db.carrito.clear()
  await db.outbox.clear()
  vi.mocked(obtenerNegocio).mockResolvedValue(negocioDemo)
  vi.mocked(obtenerCatalogo).mockResolvedValue(catalogoDemo)
  vi.mocked(obtenerTasa).mockResolvedValue(tasaDemo)
  vi.mocked(crearPedido).mockResolvedValue({ code: 'BODE-ABC234' } as never)
})

afterEach(() => {
  ponerRed(true)
})

describe('UI offline (F5)', () => {
  it('OfflineBanner aparece sin conexión y se oculta al reconectar', () => {
    render(<OfflineBanner />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent(window, new Event('offline'))
    expect(screen.getByRole('alert')).toHaveTextContent('Sin conexión')
    fireEvent(window, new Event('online'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('checkout offline encola el pedido, conserva el carrito y no llama al RPC', async () => {
    await guardarCarrito('demo', [{ productId: productosDemo[0].id, qty: 2, name: 'Harina PAN 1 kg', priceUsd: 1.5 }])
    ponerRed(false)
    renderEn('/b/demo/carrito')
    fireEvent.change(await screen.findByLabelText('Nombre *'), { target: { value: 'María Pérez' } })
    fireEvent.change(screen.getByLabelText('Teléfono (Venezuela) *'), { target: { value: '04141234567' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByText(/tu pedido quedó guardado y se enviará/)).toBeInTheDocument()
    expect(crearPedido).not.toHaveBeenCalled()
    expect(await listarPendientes()).toHaveLength(1)
  })

  it('catálogo sin red usa el cache de Dexie y lo indica', async () => {
    await guardarCatalogo('demo', negocioDemo, catalogoDemo, tasaDemo)
    vi.mocked(obtenerNegocio).mockRejectedValue(new Error('network'))
    ponerRed(false)
    renderEn('/b/demo')
    expect(await screen.findByRole('heading', { name: 'Bodega Demo' })).toBeInTheDocument()
    expect(await screen.findByText(/catálogo guardado en este dispositivo/)).toBeInTheDocument()
    expect(screen.getByText('Harina PAN 1 kg')).toBeInTheDocument()
  })
})
