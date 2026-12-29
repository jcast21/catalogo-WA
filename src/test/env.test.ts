import { describe, expect, it } from 'vitest'
import { leerEnv } from '../lib/env'

const base = {
  VITE_SUPABASE_URL: 'https://ejemplo.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'anon-de-ejemplo',
  VITE_APP_NAME: 'Catálogo VE'
}

describe('Validación de variables de entorno', () => {
  it('acepta una configuración válida', () => {
    expect(leerEnv(base).VITE_SUPABASE_URL).toBe('https://ejemplo.supabase.co')
  })

  it('rechaza una URL inválida', () => {
    expect(() => leerEnv({ ...base, VITE_SUPABASE_URL: 'no-es-url' })).toThrow()
  })

  it('rechaza la anon key vacía', () => {
    expect(() => leerEnv({ ...base, VITE_SUPABASE_ANON_KEY: '' })).toThrow()
  })

  it('usa el nombre por defecto si falta VITE_APP_NAME', () => {
    const sinNombre = {
      VITE_SUPABASE_URL: base.VITE_SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: base.VITE_SUPABASE_ANON_KEY
    }
    expect(leerEnv(sinNombre).VITE_APP_NAME).toBe('Catálogo VE')
  })

  it('usa el nombre por defecto si VITE_APP_NAME viene vacío o en blanco (regresión deploy)', () => {
    expect(leerEnv({ ...base, VITE_APP_NAME: '' }).VITE_APP_NAME).toBe('Catálogo VE')
    expect(leerEnv({ ...base, VITE_APP_NAME: '   ' }).VITE_APP_NAME).toBe('Catálogo VE')
  })
})
