import { beforeEach, describe, expect, it, vi } from 'vitest'
import { marcarPagado, subirImagen } from '../features/admin/api'
import { getSupabase } from '../lib/supabase'

vi.mock('../lib/supabase', () => ({ getSupabase: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('API del panel (F3)', () => {
  it('sube la imagen dentro de la carpeta del negocio', async () => {
    let pathCapturado = ''
    vi.mocked(getSupabase).mockReturnValue({
      storage: {
        from: () => ({
          upload: async (path: string) => {
            pathCapturado = path
            return { error: null }
          }
        })
      }
    } as never)
    const path = await subirImagen('11111111-1111-1111-1111-111111111111', new Blob(['x']))
    expect(path).toMatch(/^11111111-1111-1111-1111-111111111111\/[0-9a-f-]{36}\.webp$/)
    expect(pathCapturado).toBe(path)
  })

  it('mapea la referencia duplicada (23505) a un mensaje claro', async () => {
    vi.mocked(getSupabase).mockReturnValue({
      from: () => ({
        update: () => ({
          eq: async () => ({ error: { code: '23505', message: 'duplicate key value violates unique constraint' } })
        })
      })
    } as never)
    await expect(marcarPagado('p-1', 'pago_movil', 'REF-1')).rejects.toThrow(
      'Esa referencia de pago ya fue usada en otro pedido de este negocio'
    )
  })
})
