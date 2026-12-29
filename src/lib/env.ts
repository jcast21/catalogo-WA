import { z } from 'zod'

export const esquemaEnv = z.object({
  VITE_SUPABASE_URL: z.url('VITE_SUPABASE_URL debe ser una URL válida'),
  VITE_SUPABASE_ANON_KEY: z.string().min(1, 'VITE_SUPABASE_ANON_KEY es obligatoria'),
  // Vacío o ausente → nombre por defecto. `.default()` solo cubre undefined, no "" (bug del deploy).
  VITE_APP_NAME: z.string().optional().transform((v) => (v && v.trim() ? v.trim() : 'Catálogo VE'))
})

export type Env = z.infer<typeof esquemaEnv>

export function leerEnv(crudo: Record<string, unknown>): Env {
  return esquemaEnv.parse(crudo)
}
