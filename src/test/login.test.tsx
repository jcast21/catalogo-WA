import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Login from '../pages/Login'
import { iniciarSesion } from '../features/auth/api'
import { useAuth } from '../features/auth/context'

vi.mock('../features/auth/api', () => ({ iniciarSesion: vi.fn(), cerrarSesion: vi.fn() }))
vi.mock('../features/auth/context', () => ({ useAuth: vi.fn() }))

function montar() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Login />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAuth).mockReturnValue({ session: null, cargando: false })
})

describe('Login del dueño (F3)', () => {
  it('valida correo y contraseña antes de llamar a Auth', async () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo inválido')
    expect(iniciarSesion).not.toHaveBeenCalled()
  })

  it('inicia sesión con credenciales válidas', async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(undefined)
    montar()
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'dueno@ejemplo.com' } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreto123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    await vi.waitFor(() => expect(iniciarSesion).toHaveBeenCalledWith('dueno@ejemplo.com', 'secreto123'))
  })

  it('muestra error visible si Auth rechaza', async () => {
    vi.mocked(iniciarSesion).mockRejectedValue(new Error('No se pudo iniciar sesión: revisa correo y contraseña'))
    montar()
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'dueno@ejemplo.com' } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreto123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('revisa correo y contraseña')
  })
})
