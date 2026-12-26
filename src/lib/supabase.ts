import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { leerEnv } from './env'

let cliente: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!cliente) {
    try {
      const env = leerEnv(import.meta.env)
      cliente = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    } catch {
      throw new Error('Falta configurar .env: VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY son obligatorias')
    }
  }
  return cliente
}
