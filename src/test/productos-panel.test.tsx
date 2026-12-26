import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SeccionProductos } from '../features/admin/SeccionProductos'
import { guardarProducto, listarCategoriasAdmin, listarProductosAdmin } from '../features/admin/api'
import { negocioDemo } from './fixtures'

vi.mock('../features/admin/api', () => ({
  listarProductosAdmin: vi.fn(),
  listarCategoriasAdmin: vi.fn(),
  guardarProducto: vi.fn(),
  subirImagen: vi.fn(),
  borrarImagen: vi.fn(),
  eliminarProducto: vi.fn(),
  urlImagen: vi.fn()
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listarProductosAdmin).mockResolvedValue([])
  vi.mocked(listarCategoriasAdmin).mockResolvedValue([])
  vi.mocked(guardarProducto).mockResolvedValue(undefined)
})

describe('Panel: productos (F3)', () => {
  it('valida el precio antes de guardar', async () => {
    render(<SeccionProductos negocio={negocioDemo} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo producto' }))
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Café' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El precio debe ser mayor que 0')
    expect(guardarProducto).not.toHaveBeenCalled()
  })

  it('guarda el producto con los valores del formulario', async () => {
    render(<SeccionProductos negocio={negocioDemo} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo producto' }))
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Café' } })
    fireEvent.change(screen.getByLabelText('Precio USD *'), { target: { value: '2.50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() =>
      expect(guardarProducto).toHaveBeenCalledWith(
        negocioDemo.id,
        expect.objectContaining({ name: 'Café', price_usd: 2.5, stock: null, category_id: null, is_active: true })
      )
    )
  })
})
