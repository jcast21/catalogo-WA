// Entry Deno de sync-rates. verify_jwt = false: se autentica con el secreto propio
// (x-cron-secret), NO con la service key. La service_role key se usa SOLO aquí para
// escribir en rates (regla 7 de QWEN.md). Deploy: dashboard o `supabase functions deploy`.
import { manejarSync, type FilaTasa } from './logica.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const CRON_SECRET = Deno.env.get('CRON_SECRET')

async function fetchDolarapi(): Promise<unknown> {
  const r = await fetch('https://ve.dolarapi.com/v1/dolares')
  if (!r.ok) throw new Error(`DolarAPI HTTP ${r.status}`)
  return await r.json()
}

async function insertar(filas: FilaTasa[]): Promise<{ guardadas: number; error?: string }> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rates?on_conflict=source,fetched_at`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation,resolution=ignore-duplicates'
    },
    body: JSON.stringify(filas)
  })
  if (!r.ok) return { guardadas: 0, error: `HTTP ${r.status}: ${(await r.text()).slice(0, 200)}` }
  const data = await r.json()
  return { guardadas: Array.isArray(data) ? data.length : 0 }
}

Deno.serve((req: Request) =>
  manejarSync(req, { cronSecret: CRON_SECRET, fetchDolarapi, insertar })
)
