import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SeccionPedidos } from '../features/admin/SeccionPedidos'
import { cambiarEstado, listarPedidos, marcarPagado, type Pedido } from '../features/admin/api'
import { negocioDemo } from './fixtures'

vi.mock('../features/admin/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../features/admin/api')>()
  return { ...real, listarPedidos: vi.fn(), cambiarEstado: vi.fn(), marcarPagado: vi.fn() }
})

const pedido1: Pedido = {
  id: 'p-1',
  code: 'BODE-000001',
  customer_name: 'Ana Pérez',
  customer_phone: '584141234567',
  customer_note: null,
  delivery_type: 'pickup',
  address: null,
  total_usd: 3,
  rate_value: 100,
  rate_source: 'oficial',
  rate_fetched_at: '2026-12-25T14:00:00Z',
  total_bs: 300,
  status: 'nuevo',
  payment_method: null,
  payment_reference: null,
  paid_at: null,
  created_at: '2026-12-25T14:05:00Z'
}

const pedido2: Pedido = { ...pedido1, id: 'p-2', code: 'BODE-000002', status: 'pagado', payment_method: 'zelle', payment_reference: 'REF-9' }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listarPedidos).mockResolvedValue([pedido1, pedido2])
  vi.mocked(cambiarEstado).mockResolvedValue(undefined)
  vi.mocked(marcarPagado).mockResolvedValue(undefined)
})

describe('Panel: pedidos (F3)', () => {
  it('lista pedidos y filtra por estado', async () => {
    render(<SeccionPedidos negocio={negocioDemo} />)
    expect(await screen.findByText(/^BODE-000001/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'pagado' } })
    expect(screen.queryByText(/^BODE-000001/)).not.toBeInTheDocument()
    expect(screen.getByText(/^BODE-000002/)).toBeInTheDocument()
  })

  it('cambia el estado llamando al API', async () => {
    render(<SeccionPedidos negocio={negocioDemo} />)
    fireEvent.change(await screen.findByLabelText('Estado del pedido BODE-000001'), { target: { value: 'confirmado' } })
    await vi.waitFor(() => expect(cambiarEstado).toHaveBeenCalledWith('p-1', 'confirmado'))
  })

  it('marcar pagado exige referencia y luego llama al API', async () => {
    render(<SeccionPedidos negocio={negocioDemo} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar pagado' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La referencia de pago es obligatoria')
    expect(marcarPagado).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Referencia *'), { target: { value: 'REF-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago' }))
    await vi.waitFor(() => expect(marcarPagado).toHaveBeenCalledWith('p-1', 'pago_movil', 'REF-1'))
  })

  it('muestra mensaje claro si la referencia está duplicada', async () => {
    vi.mocked(marcarPagado).mockRejectedValue(new Error('Esa referencia de pago ya fue usada en otro pedido de este negocio'))
    render(<SeccionPedidos negocio={negocioDemo} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar pagado' }))
    fireEvent.change(screen.getByLabelText('Referencia *'), { target: { value: 'REF-9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ya fue usada en otro pedido')
  })

  it('exporta el CSV de los pedidos visibles', async () => {
    const crear = vi.fn(() => 'blob:csv')
    const revocar = vi.fn()
    vi.stubGlobal('URL', Object.assign({}, URL, { createObjectURL: crear, revokeObjectURL: revocar }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<SeccionPedidos negocio={negocioDemo} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar CSV' }))
    expect(crear).toHaveBeenCalledTimes(1)
    expect(revocar).toHaveBeenCalledWith('blob:csv')
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
})
