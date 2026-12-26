// Smoke real contra el proyecto Supabase Free (D-02/D-03). Solo usa la anon key de .env;
// nunca imprime secretos. Requiere migraciones + seed + scripts/smoke-setup.sql aplicados.
// Uso: node scripts/smoke-real.mjs  (correr únicamente tras el "listo" de Jimmy).
// Limpieza posterior: scripts/smoke-limpieza.sql en el SQL Editor.
import { readFileSync } from 'node:fs'

function leerEnv() {
  const txt = readFileSync('.env', 'utf8')
  const url = (txt.match(/^VITE_SUPABASE_URL=(.*)$/m) ?? [])[1]?.trim()
  const key = (txt.match(/^VITE_SUPABASE_ANON_KEY=(.*)$/m) ?? [])[1]?.trim()
  if (!url || !key) throw new Error('.env incompleto: faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY')
  return { url, key }
}

const { url, key } = leerEnv()
const cabeceras = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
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

async function rpc(nombre, args) {
  const r = await fetch(`${url}/rest/v1/rpc/${nombre}`, {
    method: 'POST',
    headers: cabeceras,
    body: JSON.stringify(args)
  })
  return { status: r.status, body: await r.json().catch(() => null) }
}

const SLUG = 'smoke-test'
const P_LIBRE = '99999999-9999-9999-9999-999999999001'
const P_STOCK2 = '99999999-9999-9999-9999-999999999002'
const P_AGOTADO = '99999999-9999-9999-9999-999999999003'
const payload = {
  customer_name: 'Cliente Smoke',
  customer_phone: '04140000001',
  delivery_type: 'pickup',
  items: [{ product_id: P_LIBRE, qty: 2, price_usd: 0.01 }]
}
let creado = null

await comprobar('1. anon lee el negocio smoke (RLS pública)', async () => {
  const r = await fetch(`${url}/rest/v1/businesses?slug=eq.${SLUG}&select=slug,name,is_active`, { headers: cabeceras })
  afirmar(r.status === 200, `HTTP ${r.status}`)
  const filas = await r.json()
  afirmar(filas.length === 1 && filas[0].slug === SLUG, 'falta el negocio smoke: ejecuta scripts/smoke-setup.sql en el SQL Editor')
})

await comprobar('2. create_order: forma JSON real, totales del servidor, ignora precios', async () => {
  const { status, body } = await rpc('create_order', { p_slug: SLUG, p_payload: payload })
  afirmar(status === 200 && body, `HTTP ${status}: ${JSON.stringify(body).slice(0, 160)}`)
  afirmar(typeof body.code === 'string' && /^SMOK-[A-Z2-7]{6}$/.test(body.code), 'code con formato inválido')
  afirmar(typeof body.total_usd === 'number' && body.total_usd === 3, 'total_usd debe ser number 3 (precio del servidor, no 0.02 del cliente)')
  afirmar(typeof body.total_bs === 'number', 'total_bs debe ser number')
  afirmar(typeof body.rate_value === 'number' && body.rate_value > 0, 'rate_value debe ser number > 0')
  afirmar(typeof body.rate_source === 'string' && typeof body.rate_stale === 'boolean', 'rate_source/rate_stale con tipo incorrecto')
  afirmar(typeof body.rate_fetched_at === 'string' && !Number.isNaN(Date.parse(body.rate_fetched_at)), 'rate_fetched_at debe ser fecha ISO')
  afirmar(body.total_bs === Math.round(body.total_usd * body.rate_value * 100) / 100, 'total_bs no cuadra con la tasa devuelta')
  afirmar(typeof body.whatsapp_url === 'string' && body.whatsapp_url.startsWith('https://wa.me/584140000000?text='), 'whatsapp_url inválida')
  creado = body
})

await comprobar('3. anon NO lee orders (RLS)', async () => {
  const r = await fetch(`${url}/rest/v1/orders?select=code`, { headers: cabeceras })
  afirmar(r.status === 200, `HTTP ${r.status}`)
  const filas = await r.json()
  afirmar(Array.isArray(filas) && filas.length === 0, 'anon pudo leer orders')
})

await comprobar('4. payload inválido → 400 con código PostgREST P0001', async () => {
  const { status, body } = await rpc('create_order', {
    p_slug: SLUG,
    p_payload: { ...payload, customer_name: 'X', customer_phone: '04140000002' }
  })
  afirmar(status === 400, `HTTP ${status} (esperado 400)`)
  afirmar(body && body.code === 'P0001', `código ${body?.code} (esperado P0001)`)
  afirmar(/nombre inválido/.test(body.message ?? ''), 'mensaje de error inesperado')
})

await comprobar('5. get_order_status: last4 correcto → estado; incorrecto → P0001', async () => {
  afirmar(creado, 'falta el pedido de la aserción 2')
  const ok = await rpc('get_order_status', { p_code: creado.code, p_phone_last4: '0001' })
  afirmar(ok.status === 200 && ok.body.status === 'nuevo', 'estado inesperado')
  afirmar(ok.body.total_usd === creado.total_usd && ok.body.total_bs === creado.total_bs, 'totales no coinciden con lo creado')
  afirmar(!('customer_name' in ok.body), 'filtra datos del cliente')
  const mal = await rpc('get_order_status', { p_code: creado.code, p_phone_last4: '9999' })
  afirmar(mal.status === 400 && mal.body?.code === 'P0001' && /pedido no encontrado/.test(mal.body.message), 'last4 incorrecto no rechazado')
})

await comprobar('6. stock (D-01): qty>stock → "solo quedan N"; stock 0 → "agotado"', async () => {
  const excedido = await rpc('create_order', {
    p_slug: SLUG,
    p_payload: { ...payload, customer_phone: '04140000003', items: [{ product_id: P_STOCK2, qty: 3 }] }
  })
  afirmar(excedido.status === 400 && excedido.body?.code === 'P0001' && /solo quedan 2/.test(excedido.body.message), 'stock excedido no rechazado')
  const agotado = await rpc('create_order', {
    p_slug: SLUG,
    p_payload: { ...payload, customer_phone: '04140000004', items: [{ product_id: P_AGOTADO, qty: 1 }] }
  })
  afirmar(agotado.status === 400 && /agotado/.test(agotado.body?.message ?? ''), 'agotado no rechazado')
})

const verdes = resultados.filter(Boolean).length
console.log(`SMOKE REAL: ${verdes}/6 aserciones`)
console.log('Limpieza: ejecuta scripts/smoke-limpieza.sql en el SQL Editor (anon no puede borrar; service_role prohibido fuera de Edge Functions).')
process.exit(verdes === 6 ? 0 : 1)
