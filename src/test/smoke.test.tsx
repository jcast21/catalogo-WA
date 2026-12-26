import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { listarNegocios, obtenerNegocio } from '../features/catalogo/api'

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
  vi.mocked(listarNegocios).mockResolvedValue([])
})

describe('Rutas base (humo)', () => {
  it('muestra la landing en / con lista vacía de negocios', async () => {
    renderEn('/')
    expect(await screen.findByRole('heading', { name: 'Catálogo VE', level: 1 })).toBeInTheDocument()
    expect(await screen.findByText('Aún no hay negocios disponibles.')).toBeInTheDocument()
  })

  it('muestra el acceso del dueño en /login', async () => {
    renderEn('/login')
    expect(await screen.findByRole('heading', { name: /acceso del dueño/i })).toBeInTheDocument()
  })

  it('muestra 404 en rutas desconocidas', () => {
    renderEn('/ruta-inexistente')
    expect(screen.getByRole('heading', { name: /página no encontrada/i })).toBeInTheDocument()
  })

  it('muestra error visible en /b/:slug si el negocio no existe', async () => {
    vi.mocked(obtenerNegocio).mockRejectedValue(new Error('Negocio no encontrado o no disponible'))
    renderEn('/b/no-existe')
    expect(await screen.findByRole('alert')).toHaveTextContent('Negocio no encontrado o no disponible')
  })
})
