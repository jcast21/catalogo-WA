import { describe, expect, it } from 'vitest'
import { bs, fechaHora, tasaBs, usd } from '../lib/formato'

describe('Formato es-VE de moneda y fecha', () => {
  it('formatea USD con coma decimal', () => {
    expect(usd(3)).toBe('$3,00')
    expect(usd(1234.5)).toBe('$1.234,50')
  })

  it('formatea Bs con coma decimal', () => {
    expect(bs(300)).toBe('Bs 300,00')
  })

  it('formatea la tasa sin ceros finales', () => {
    expect(tasaBs(100)).toBe('100')
    expect(tasaBs(100.5)).toBe('100,5')
  })

  it('formatea fecha/hora en zona de Caracas', () => {
    const texto = fechaHora('2026-12-25T18:00:00Z')
    expect(texto).toContain('25/12/2026')
    expect(texto).toContain('14:00')
  })
})
