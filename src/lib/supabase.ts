import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { esquemaEnv } from './env'

let cliente: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!cliente) {
    const resultado = esquemaEnv.safeParse(import.meta.env)
    if (!resultado.success) {
      const campos = resultado.error.issues.map((i) => i.path.join('.')).join(', ')
      throw new Error(`Configuración de entorno inválida (campos: ${campos}). Revisa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.`)
    }
    cliente = createClient(resultado.data.VITE_SUPABASE_URL, resultado.data.VITE_SUPABASE_ANON_KEY)
  }
  return cliente
}
