// Gate real de F5 (D-02): notify-owner desplegada + Database Webhook + Telegram + notify_log.
// Requisitos: función notify-owner desplegada (verify_jwt=false), secrets WEBHOOK_SECRET y
// TELEGRAM_BOT_TOKEN, webhook AFTER INSERT en orders (scripts/f5-webhook.sql), y el negocio
// bodega-demo con telegram_chat_id configurado (panel Ajustes o SQL). .env con URL/anon,
// WEBHOOK_SECRET y F3_OWNER_A_EMAIL/PASSWORD. Uso: node scripts/f5-real.mjs (tras "listo F5").
import { readFileSync } from 'node:fs'

function leerEnv() {
  const txt = readFileSync('.env', 'utf8')
  const leer = (n) => (txt.match(new RegExp(`^${n}=(.*)$`, 'm')) ?? [])[1]?.trim()
  const requeridas = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'WEBHOOK_SECRET', 'F3_OWNER_A_EMAIL', 'F3_OWNER_A_PASSWORD']
  const valores = Object.fromEntries(requeridas.map((n) => [n, leer(n)]))
  const faltan = requeridas.filter((n) => !valores[n])
  if (faltan.length) throw new Error(`Faltan en .env: ${faltan.join(', ')}`)
  return valores
}

const env = leerEnv()
const url = env.VITE_SUPABASE_URL
const anon = env.VITE_SUPABASE_ANON_KEY
const funcion = `${url}/functions/v1/notify-owner`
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

async function entrar(email, password) {
  const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  const body = await r.json().catch(() => null)
  if (!r.ok || !body?.access_token) throw new Error(`GoTrue HTTP ${r.status}`)
  return body.access_token
}

async function rest(path, token = anon) {
  const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } })
  return { status: r.status, json: await r.json().catch(() => null) }
}

let tokenA = null
let orderId = null
let businessA = null

await comprobar('1. notify-owner con secreto incorrecto → 401', async () => {
  const r = await fetch(funcion, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-webhook-secret': 'equivocado' }, body: '{}' })
  afirmar(r.status === 401, `esperado 401, llegó HTTP ${r.status}`)
})

await comprobar('2. notify-owner rechaza GET → 405', async () => {
  const r = await fetch(funcion, { method: 'GET', headers: { 'x-webhook-secret': env.WEBHOOK_SECRET } })
  afirmar(r.status === 405, `esperado 405, llegó HTTP ${r.status}`)
})

await comprobar('3. crear pedido dispara el webhook sin registrar fallo en notify_log', async () => {
  tokenA = await entrar(env.F3_OWNER_A_EMAIL, env.F3_OWNER_A_PASSWORD)
  const negocios = await rest('businesses?select=id,slug,telegram_chat_id&slug=eq.bodega-demo')
  businessA = negocios.json[0]?.id
  afirmar(businessA, 'falta bodega-demo')
  if (!negocios.json[0].telegram_chat_id) {
    console.log('   AVISO: bodega-demo sin telegram_chat_id; configure el chat del negocio para recibir el mensaje.')
  }
  const r = await fetch(`${url}/rest/v1/rpc/create_order`, {
    method: 'POST',
    headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_slug: 'bodega-demo',
      p_payload: { customer_name: 'Cliente F5', customer_phone: '04140000020', delivery_type: 'pickup', items: [{ product_id: 'aaaaaaaa-0000-0000-0000-000000000001', qty: 1 }] }
    })
  })
  const body = await r.json()
  afirmar(r.status === 200 && body.code, `create_order HTTP ${r.status}: ${JSON.stringify(body).slice(0, 160)}`)
  const pedido = await rest(`orders?select=id&code=eq.${body.code}`, tokenA)
  orderId = pedido.json[0]?.id
  afirmar(orderId, 'no se obtuvo el id del pedido')
  // Esperar un momento a que el webhook asíncrono procese.
  await new Promise((res) => setTimeout(res, 3000))
  const fallos = await rest(`notify_log?select=id&order_id=eq.${orderId}`, tokenA)
  afirmar(fallos.status === 200 && fallos.json.length === 0, `notify_log registró un fallo para el pedido: ${JSON.stringify(fallos.json).slice(0, 160)}`)
})

await comprobar('4. RLS notify_log: dueño lee lo suyo, anon no lee nada', async () => {
  const mio = await rest(`notify_log?select=id&business_id=eq.${businessA}`, tokenA)
  afirmar(mio.status === 200, `dueño HTTP ${mio.status}`)
  const anonimo = await rest('notify_log?select=id')
  afirmar(anonimo.status === 200 && anonimo.json.length === 0, 'anon no debe leer notify_log')
})

const verdes = resultados.filter(Boolean).length
console.log(`F5 REAL: ${verdes}/4 aserciones`)
console.log('Confirma manualmente que el mensaje del pedido llegó al Telegram del negocio (chat_id configurado).')
console.log('Limpieza: borra el pedido de prueba (customer_phone 584140000020) desde el SQL Editor.')
process.exit(verdes === 4 ? 0 : 1)
