import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import type { Session } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminGuard } from '../features/admin/AdminGuard'
import { obtenerNegocioAdmin, verificarMembresia } from '../features/admin/api'
import { useAuth } from '../features/auth/context'
import { negocioDemo } from './fixtures'

vi.mock('../features/auth/context', () => ({ useAuth: vi.fn() }))
vi.mock('../features/admin/api', () => ({
  obtenerNegocioAdmin: vi.fn(),
  verificarMembresia: vi.fn()
}))

const sesionFalsa = { user: { id: 'user-1' } } as unknown as Session

function montar() {
  return render(
    <MemoryRouter initialEntries={['/b/demo/admin']}>
      <Routes>
        <Route path="/login" element={<p>pantalla de login</p>} />
        <Route
          path="/b/:slug/admin"
          element={
            <AdminGuard>
              <p>contenido del panel</p>
            </AdminGuard>
          }
        />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AdminGuard (F3)', () => {
  it('redirige a /login cuando no hay sesión', async () => {
    vi.mocked(useAuth).mockReturnValue({ session: null, cargando: false })
    montar()
    expect(await screen.findByText('pantalla de login')).toBeInTheDocument()
  })

  it('muestra el panel con sesión y membership del negocio', async () => {
    vi.mocked(useAuth).mockReturnValue({ session: sesionFalsa, cargando: false })
    vi.mocked(obtenerNegocioAdmin).mockResolvedValue(negocioDemo)
    vi.mocked(verificarMembresia).mockResolvedValue(true)
    montar()
    expect(await screen.findByText('contenido del panel')).toBeInTheDocument()
    expect(verificarMembresia).toHaveBeenCalledWith(negocioDemo.id, 'user-1')
  })

  it('niega el acceso cuando no hay membership', async () => {
    vi.mocked(useAuth).mockReturnValue({ session: sesionFalsa, cargando: false })
    vi.mocked(obtenerNegocioAdmin).mockResolvedValue(negocioDemo)
    vi.mocked(verificarMembresia).mockResolvedValue(false)
    montar()
    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes acceso a este negocio')
  })
})
