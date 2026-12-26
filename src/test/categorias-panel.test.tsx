import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SeccionCategorias } from '../features/admin/SeccionCategorias'
import { guardarCategoria, listarCategoriasAdmin } from '../features/admin/api'
import { negocioDemo } from './fixtures'

vi.mock('../features/admin/api', () => ({
  listarCategoriasAdmin: vi.fn(),
  guardarCategoria: vi.fn(),
  eliminarCategoria: vi.fn()
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listarCategoriasAdmin).mockResolvedValue([{ id: 'c-1', name: 'Despensa', sort: 1 }])
  vi.mocked(guardarCategoria).mockResolvedValue(undefined)
})

describe('Panel: categorías (F3)', () => {
  it('crea una categoría con nombre y orden', async () => {
    render(<SeccionCategorias negocio={negocioDemo} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva categoría' }))
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Bebidas' } })
    fireEvent.change(screen.getByLabelText('Orden'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() =>
      expect(guardarCategoria).toHaveBeenCalledWith(negocioDemo.id, { id: undefined, name: 'Bebidas', sort: 2 })
    )
  })
})
