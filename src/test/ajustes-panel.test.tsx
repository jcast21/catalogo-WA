import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SeccionAjustes } from '../features/admin/SeccionAjustes'
import { guardarAjustes } from '../features/admin/api'
import { negocioDemo } from './fixtures'

vi.mock('../features/admin/api', () => ({ guardarAjustes: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(guardarAjustes).mockResolvedValue(undefined)
})

describe('Panel: ajustes (F3)', () => {
  it('rechaza whatsapp que no está en formato 58', async () => {
    render(<SeccionAjustes negocio={negocioDemo} onGuardado={vi.fn()} />)
    fireEvent.change(screen.getByLabelText(/WhatsApp/), { target: { value: '04141234567' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Formato inválido')
    expect(guardarAjustes).not.toHaveBeenCalled()
  })

  it('exige tasa manual cuando la fuente es manual', async () => {
    render(<SeccionAjustes negocio={negocioDemo} onGuardado={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Fuente de la tasa *'), { target: { value: 'manual' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('tasa manual debe ser un número mayor que 0')
    expect(guardarAjustes).not.toHaveBeenCalled()
  })

  it('guarda los ajustes y notifica al panel', async () => {
    const onGuardado = vi.fn()
    render(<SeccionAjustes negocio={negocioDemo} onGuardado={onGuardado} />)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }))
    await vi.waitFor(() =>
      expect(guardarAjustes).toHaveBeenCalledWith(
        negocioDemo.id,
        expect.objectContaining({ whatsapp_phone: '584141234567', rate_source: 'oficial', rate_manual: null })
      )
    )
    expect(await screen.findByText('Ajustes guardados.')).toBeInTheDocument()
    expect(onGuardado).toHaveBeenCalled()
  })
})
