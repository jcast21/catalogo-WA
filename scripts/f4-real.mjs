// Gate real de F4 (D-02): la Edge Function sync-rates desplegada + tasas reales en la DB.
// Requiere .env con VITE_SUPABASE_URL/ANON_KEY y CRON_SECRET (el mismo que Supabase Secrets),
// la función desplegada con verify_jwt=false y los secrets CRON_SECRET/SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY.
// Uso: node scripts/f4-real.mjs  (correr tras el "listo F4" de Jimmy). No imprime secretos.
import { readFileSync } from 'node:fs'

function leerEnv() {
  const txt = readFileSync('.env', 'utf8')
  const leer = (n) => (txt.match(new RegExp(`^${n}=(.*)$`, 'm')) ?? [])[1]?.trim()
  const requeridas = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'CRON_SECRET']
  const valores = Object.fromEntries(requeridas.map((n) => [n, leer(n)]))
  const faltan = requeridas.filter((n) => !valores[n])
  if (faltan.length) throw new Error(`Faltan en .env: ${faltan.join(', ')}`)
  return valores
}

const env = leerEnv()
const url = env.VITE_SUPABASE_URL
const anon = env.VITE_SUPABASE_ANON_KEY
const funcion = `${url}/functions/v1/sync-rates`
const resultados = []

function afirmar(cond, msg) {
  if (!cond) throw new Error(msg)
}

async function comprobar(nombre, fn) {
  try {
    await fn()
    resultados.push(true)
    console.log(`OK   ${nombre}`)
  } catch (e) {
    resultados.push(false)
    console.log(`FAIL ${nombre}: ${e.message}`)
  }
}

async function llamar(secreto, metodo = 'POST') {
  const headers = { 'Content-Type': 'application/json' }
  if (secreto !== undefined) headers['x-cron-secret'] = secreto
  const r = await fetch(funcion, { method: metodo, headers, body: metodo === 'POST' ? '{}' : undefined })
  return { status: r.status, body: await r.json().catch(() => null) }
}

await comprobar('1. sync-rates con el secreto correcto guarda oficial y paralelo', async () => {
  const { status, body } = await llamar(env.CRON_SECRET)
  afirmar(status === 200 && body, `HTTP ${status}: ${JSON.stringify(body).slice(0, 160)}`)
  afirmar(body.ok === true && body.guardadas === 2 && Array.isArray(body.errores) && body.errores.length === 0,
    `esperado { ok:true, guardadas:2, errores:[] }, llegó ${JSON.stringify(body).slice(0, 160)}`)
})

await comprobar('2. sync-rates con secreto incorrecto → 401', async () => {
  const { status, body } = await llamar('secreto-equivocado')
  afirmar(status === 401 && body?.ok === false, `esperado 401, llegó HTTP ${status}`)
})

await comprobar('3. sync-rates rechaza GET → 405', async () => {
  const { status } = await llamar(env.CRON_SECRET, 'GET')
  afirmar(status === 405, `esperado 405, llegó HTTP ${status}`)
})

await comprobar('4. anon lee tasas frescas (oficial y paralelo) con fuente y fecha', async () => {
  const r = await fetch(`${url}/rest/v1/rates?select=source,value,source_updated_at,fetched_at&order=fetched_at.desc&limit=10`, {
    headers: { apikey: anon, Authorization: `Bearer ${anon}` }
  })
  afirmar(r.status === 200, `HTTP ${r.status}`)
  const filas = await r.json()
  const fuentes = new Set(filas.map((f) => f.source))
  afirmar(fuentes.has('oficial') && fuentes.has('paralelo'), 'faltan tasas oficial/paralelo')
  const recientes = filas.filter((f) => Date.now() - new Date(f.fetched_at).getTime() < 10 * 60 * 1000)
  afirmar(recientes.length >= 2, 'no hay tasas recién sincronizadas (últimos 10 min)')
  afirmar(recientes.every((f) => Number(f.value) > 0 && f.source_updated_at), 'tasas sin valor o sin fecha de fuente')
})

const verdes = resultados.filter(Boolean).length
console.log(`F4 REAL: ${verdes}/4 aserciones`)
console.log('El cron sync-rates-6h queda programado; verifica con: select jobname, schedule from cron.job;')
process.exit(verdes === 4 ? 0 : 1)
