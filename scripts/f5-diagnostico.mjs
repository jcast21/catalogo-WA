// Diagnóstico F5 (temporal): llama a notify-owner directamente con un payload INSERT válido
// y el secreto correcto, e inspecciona la respuesta, notify_log y el chat_id del negocio.
// No imprime secretos (token/secret); solo estados y mensajes de error.
import { readFileSync } from 'node:fs'

const txt = readFileSync('.env', 'utf8')
const leer = (n) => (txt.match(new RegExp(`^${n}=(.*)$`, 'm')) ?? [])[1]?.trim()
const url = leer('VITE_SUPABASE_URL')
const anon = leer('VITE_SUPABASE_ANON_KEY')
const secreto = leer('WEBHOOK_SECRET')
const funcion = `${url}/functions/v1/notify-owner`

async function entrar(email, password) {
  const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  const b = await r.json()
  if (!r.ok) throw new Error(`GoTrue ${r.status}: ${JSON.stringify(b).slice(0, 150)}`)
  return b.access_token
}
async function rest(path, token = anon) {
  const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } })
  return { status: r.status, json: await r.json().catch(() => null) }
}

const tokenA = await entrar(leer('F3_OWNER_A_EMAIL'), leer('F3_OWNER_A_PASSWORD'))
const neg = await rest('businesses?select=id,slug,telegram_chat_id&slug=eq.bodega-demo')
const business = neg.json[0]
console.log('negocio bodega-demo:', business ? 'existe' : 'NO EXISTE')
const chat = business?.telegram_chat_id
console.log('telegram_chat_id:', chat ? `configurado (termina en ...${String(chat).slice(-4)})` : 'NULL / vacío')

// Crear un pedido de prueba para tener un record real.
const cr = await fetch(`${url}/rest/v1/rpc/create_order`, {
  method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_slug: 'bodega-demo', p_payload: { customer_name: 'Diagnostico F5', customer_phone: '04140000021', delivery_type: 'pickup', items: [{ product_id: 'aaaaaaaa-0000-0000-0000-000000000001', qty: 1 }] } })
})
const pedido = await cr.json()
console.log('create_order:', cr.status, pedido.code ?? JSON.stringify(pedido).slice(0, 150))
const fila = await rest(`orders?select=id,business_id,code&code=eq.${pedido.code}`, tokenA)
const record = fila.json[0]
console.log('record obtenido:', record ? 'sí' : 'NO (RLS?)')

// Llamada DIRECTA a notify-owner con el secreto correcto y payload INSERT válido.
const resp = await fetch(funcion, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-webhook-secret': secreto },
  body: JSON.stringify({ type: 'INSERT', table: 'orders', schema: 'public', record, old_record: null })
})
const cuerpo = await resp.text()
console.log('notify-owner DIRECTO:', resp.status, cuerpo.slice(0, 300))

// notify_log reciente del negocio (posibles fallos registrados).
const log = await rest(`notify_log?select=error,created_at&business_id=eq.${business.id}&order=created_at.desc&limit=5`, tokenA)
console.log('notify_log reciente:', JSON.stringify(log.json).slice(0, 400))
console.log('Si notify-owner devolvió {ok:true} pero no llegó el mensaje: revisa que el chat_id sea el TUYO (numérico) y que hayas iniciado el bot con /start.')
