import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { obtenerCatalogo, obtenerNegocio, obtenerTasa } from '../features/catalogo/api'
import { catalogoDemo, negocioDemo, tasaDemo } from './fixtures'

vi.mock('../features/catalogo/api', () => ({
  obtenerNegocio: vi.fn(),
  obtenerCatalogo: vi.fn(),
  obtenerTasa: vi.fn(),
  listarNegocios: vi.fn(),
  urlImagen: vi.fn((p: string) => `https://ejemplo.test/${p}`)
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

describe('Catálogo público /b/:slug', () => {
  it('muestra negocio, productos con USD y Bs, y tasa con fuente y fecha', async () => {
    renderEn('/b/demo')
    expect(await screen.findByRole('heading', { name: 'Bodega Demo' })).toBeInTheDocument()
    expect(await screen.findByText('Harina PAN 1 kg')).toBeInTheDocument()
    expect(screen.getByText('$1,50')).toBeInTheDocument()
    expect(screen.getByText(/Bs 150,00/)).toBeInTheDocument()
    const tasa = screen.getByText(/Tasa:/)
    expect(tasa).toHaveTextContent('oficial')
    expect(tasa).toHaveTextContent('25/12/2026')
  })

  it('muestra banner cuando la tasa tiene más de 24 h', async () => {
    vi.mocked(obtenerTasa).mockResolvedValue({ ...tasaDemo, stale: true })
    renderEn('/b/demo')
    expect(await screen.findByRole('alert')).toHaveTextContent(/más de 24 horas/)
  })

  it('agregar al carrito actualiza el contador del header', async () => {
    renderEn('/b/demo')
    const botones = await screen.findAllByRole('button', { name: 'Agregar' })
    fireEvent.click(botones[0])
    expect(await screen.findByRole('link', { name: /Carrito \(1\)/ })).toBeInTheDocument()
  })

  it('muestra error visible si el negocio no existe', async () => {
    vi.mocked(obtenerNegocio).mockRejectedValue(new Error('Negocio no encontrado o no disponible'))
    renderEn('/b/no-existe')
    expect(await screen.findByRole('alert')).toHaveTextContent('Negocio no encontrado o no disponible')
  })
})
