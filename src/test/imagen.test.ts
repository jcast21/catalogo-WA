import { afterEach, describe, expect, it, vi } from 'vitest'
import { comprimirWebP } from '../lib/imagen'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function prepararCanvas(tamaños: number[]) {
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 2000, height: 1000, close: vi.fn() })))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn()
  } as unknown as CanvasRenderingContext2D)
  let i = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => {
    const size = tamaños[Math.min(i, tamaños.length - 1)]
    i++
    cb(new Blob([new Uint8Array(size)]))
  })
}

describe('Compresión WebP en el navegador (F3)', () => {
  it('reduce la calidad hasta quedar por debajo de 200 KB', async () => {
    prepararCanvas([300 * 1024, 150 * 1024])
    const blob = await comprimirWebP(new Blob(['x']))
    expect(blob.size).toBeLessThanOrEqual(200 * 1024)
    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalledTimes(2)
    expect(vi.mocked(HTMLCanvasElement.prototype.toBlob).mock.calls[0][1]).toBe('image/webp')
  })

  it('falla con mensaje claro si ni la calidad mínima alcanza', async () => {
    prepararCanvas([300 * 1024])
    await expect(comprimirWebP(new Blob(['x']))).rejects.toThrow(/200 KB/)
  })
})
