import { defineConfig } from 'vitest/config'

// F1: Postgres embebido (PGlite) con las migraciones reales + stub de auth de Supabase.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['supabase/tests/**/*.test.ts'],
    testTimeout: 60000,
    hookTimeout: 120000
  }
})
