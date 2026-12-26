import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { obtenerCatalogo, obtenerNegocio, obtenerTasa } from '../features/catalogo/api'
import { obtenerEstadoPedido } from '../features/pedido/api'
import { catalogoDemo, estadoPedidoDemo, negocioDemo, tasaDemo } from './fixtures'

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

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.mocked(obtenerNegocio).mockResolvedValue(negocioDemo)
  vi.mocked(obtenerCatalogo).mockResolvedValue(catalogoDemo)
  vi.mocked(obtenerTasa).mockResolvedValue(tasaDemo)
})

describe('Estado del pedido /b/:slug/pedido/:code', () => {
  it('consulta con code + últimos 4 y muestra estado y totales', async () => {
    vi.mocked(obtenerEstadoPedido).mockResolvedValue(estadoPedidoDemo)
    renderEn('/b/demo/pedido/BODE-ABC234')
    fireEvent.change(await screen.findByLabelText('Últimos 4 dígitos del teléfono'), { target: { value: '4567' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ver estado' }))
    expect(await screen.findByText('Nuevo')).toBeInTheDocument()
    expect(obtenerEstadoPedido).toHaveBeenCalledWith('BODE-ABC234', '4567')
    expect(screen.getByText(/Bs 300,00/)).toBeInTheDocument()
  })

  it('muestra error controlado si los últimos 4 no coinciden', async () => {
    vi.mocked(obtenerEstadoPedido).mockRejectedValue(
      new Error('Pedido no encontrado: verifica el código y los últimos 4 del teléfono')
    )
    renderEn('/b/demo/pedido/BODE-ABC234')
    fireEvent.change(await screen.findByLabelText('Últimos 4 dígitos del teléfono'), { target: { value: '0000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ver estado' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Pedido no encontrado')
  })

  it('valida el formato de los últimos 4 antes de llamar al RPC', async () => {
    renderEn('/b/demo/pedido/BODE-ABC234')
    fireEvent.change(await screen.findByLabelText('Últimos 4 dígitos del teléfono'), { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ver estado' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa los 4 últimos dígitos')
    expect(obtenerEstadoPedido).not.toHaveBeenCalled()
  })
})
