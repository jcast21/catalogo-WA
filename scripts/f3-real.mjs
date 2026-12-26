// Verificación real de F3 (D-02): GoTrue, PostgREST con JWT de dueño y Storage reales.
// Requiere .env con VITE_SUPABASE_URL/ANON_KEY + credenciales de los 2 dueños demo,
// migración 0005 aplicada y scripts/f3-setup.sql ejecutado en el SQL Editor.
// Uso: node scripts/f3-real.mjs  (correr tras el "listo F3" de Jimmy). No imprime secretos.
// Limpieza posterior: scripts/f3-limpieza.sql en el SQL Editor.
import { readFileSync } from 'node:fs'

function leerEnv() {
  const txt = readFileSync('.env', 'utf8')
  const leer = (n) => (txt.match(new RegExp(`^${n}=(.*)$`, 'm')) ?? [])[1]?.trim()
  const requeridas = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'F3_OWNER_A_EMAIL', 'F3_OWNER_A_PASSWORD', 'F3_OWNER_B_EMAIL', 'F3_OWNER_B_PASSWORD']
  const valores = Object.fromEntries(requeridas.map((n) => [n, leer(n)]))
  const faltan = requeridas.filter((n) => !valores[n])
  if (faltan.length) throw new Error(`Faltan en .env: ${faltan.join(', ')}`)
  return valores
}

const env = leerEnv()
const url = env.VITE_SUPABASE_URL
const anon = env.VITE_SUPABASE_ANON_KEY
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
  if (!r.ok || !body?.access_token) throw new Error(`GoTrue HTTP ${r.status}: ${JSON.stringify(body).slice(0, 160)}`)
  return { token: body.access_token, userId: body.user.id }
}

async function rest(path, { token = anon, method = 'GET', body, prefer } = {}) {
  const headers = { apikey: anon, Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (prefer) headers.Prefer = prefer
  const r = await fetch(`${url}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const texto = await r.text()
  let json = null
  try { json = JSON.parse(texto) } catch { /* respuesta vacía */ }
  return { status: r.status, json, texto }
}

const PNG_1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
let A, B, bidA, bidB
let pedido1 = null
let pedido2 = null
const refUnica = `REF-F3-${Date.now()}`

await comprobar('1. GoTrue real: los dos dueños inician sesión', async () => {
  A = await entrar(env.F3_OWNER_A_EMAIL, env.F3_OWNER_A_PASSWORD)
  B = await entrar(env.F3_OWNER_B_EMAIL, env.F3_OWNER_B_PASSWORD)
  afirmar(A.userId !== B.userId, 'los dueños deben ser usuarios distintos')
  const negocios = await rest('businesses?select=id,slug&slug=in.(bodega-demo,arepera-demo)')
  afirmar(negocios.status === 200, `businesses HTTP ${negocios.status}`)
  bidA = negocios.json.find((n) => n.slug === 'bodega-demo')?.id
  bidB = negocios.json.find((n) => n.slug === 'arepera-demo')?.id
  afirmar(bidA && bidB, 'faltan los negocios demo: aplica migraciones + seed')
})

await comprobar('2. Membresías: A ve la suya, no la de B', async () => {
  const propia = await rest(`memberships?select=role&business_id=eq.${bidA}&user_id=eq.${A.userId}`, { token: A.token })
  afirmar(propia.status === 200 && propia.json.length === 1 && propia.json[0].role === 'owner', 'A debe ser owner de bodega-demo (¿f3-setup.sql?)')
  const ajena = await rest(`memberships?select=role&business_id=eq.${bidB}`, { token: A.token })
  afirmar(ajena.status === 200 && ajena.json.length === 0, 'A no debe ver membresías de B')
})

await comprobar('3. A actualiza un producto propio (y restaura el precio)', async () => {
  const upd = await rest(`products?business_id=eq.${bidA}&name=eq.Harina PAN 1 kg`, {
    token: A.token, method: 'PATCH', body: { price_usd: 1.6 }, prefer: 'return=representation'
  })
  afirmar(upd.status === 200 && upd.json.length === 1 && Number(upd.json[0].price_usd) === 1.6, 'A debe poder editar su producto')
  const back = await rest(`products?id=eq.${upd.json[0].id}`, { token: A.token, method: 'PATCH', body: { price_usd: 1.5 } })
  afirmar(back.status === 200 || back.status === 204, 'restauración del precio falló')
})

await comprobar('4. A no puede editar ni borrar productos de B (0 filas)', async () => {
  const upd = await rest(`products?business_id=eq.${bidB}`, { token: A.token, method: 'PATCH', body: { name: 'hack' }, prefer: 'return=representation' })
  afirmar(upd.status === 200 && upd.json.length === 0, 'A no debe editar productos de B')
  const del = await rest(`products?business_id=eq.${bidB}`, { token: A.token, method: 'DELETE', prefer: 'return=representation' })
  afirmar(del.status === 200 && del.json.length === 0, 'A no debe borrar productos de B')
})

await comprobar('5. A no puede insertar productos en B (RLS 42501)', async () => {
  const ins = await rest('products', { token: A.token, method: 'POST', body: { business_id: bidB, name: 'Producto F3 intruso', price_usd: 1 } })
  afirmar(ins.status >= 400 && /42501|row-level security/.test(ins.texto), `esperado rechazo RLS, llegó HTTP ${ins.status}`)
})

await comprobar('6. Pedidos: A ve los suyos, no los de B', async () => {
  for (const [i, tel] of ['04140000010', '04140000011'].entries()) {
    const ya = await rest(`orders?select=id,code&business_id=eq.${bidA}&customer_phone=eq.58${tel.slice(1)}`, { token: A.token })
    if (ya.json?.length) {
      if (i === 0) pedido1 = ya.json[0]
      else pedido2 = ya.json[0]
      continue
    }
    const r = await fetch(`${url}/rest/v1/rpc/create_order`, {
      method: 'POST',
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_slug: 'bodega-demo',
        p_payload: { customer_name: 'Cliente F3', customer_phone: tel, delivery_type: 'pickup', items: [{ product_id: 'aaaaaaaa-0000-0000-0000-000000000001', qty: 1 }] }
      })
    })
    const body = await r.json()
    afirmar(r.status === 200 && body.code, `create_order HTTP ${r.status}: ${JSON.stringify(body).slice(0, 160)}`)
    const fila = await rest(`orders?select=id,code&code=eq.${body.code}`, { token: A.token })
    if (i === 0) pedido1 = fila.json[0]
    else pedido2 = fila.json[0]
  }
  afirmar(pedido1 && pedido2, 'no se obtuvieron los pedidos de prueba')
  const mios = await rest(`orders?select=id&business_id=eq.${bidA}`, { token: A.token })
  afirmar(mios.status === 200 && mios.json.length >= 2, 'A debe ver sus pedidos')
  const ajenos = await rest(`orders?select=id&business_id=eq.${bidB}`, { token: A.token })
  afirmar(ajenos.status === 200 && ajenos.json.length === 0, 'A no debe ver pedidos de B')
})

await comprobar('7. Marcar pagado: referencia única (duplicada → 409/23505)', async () => {
  const ok = await rest(`orders?id=eq.${pedido1.id}`, {
    token: A.token, method: 'PATCH',
    body: { status: 'pagado', payment_method: 'pago_movil', payment_reference: refUnica, paid_at: new Date().toISOString() },
    prefer: 'return=representation'
  })
  afirmar(ok.status === 200 && ok.json[0]?.status === 'pagado', 'A debe poder marcar pagado su pedido')
  const dup = await rest(`orders?id=eq.${pedido2.id}`, {
    token: A.token, method: 'PATCH',
    body: { status: 'pagado', payment_method: 'pago_movil', payment_reference: refUnica, paid_at: new Date().toISOString() }
  })
  afirmar(dup.status === 409 && /23505|duplicate/.test(dup.texto), `esperado 409/23505, llegó HTTP ${dup.status}`)
})

await comprobar('8. A cambia el estado de un pedido propio', async () => {
  const r = await rest(`orders?id=eq.${pedido2.id}`, { token: A.token, method: 'PATCH', body: { status: 'confirmado' }, prefer: 'return=representation' })
  afirmar(r.status === 200 && r.json[0]?.status === 'confirmado', 'cambio de estado falló')
})

await comprobar('9. Storage real: A sube a su carpeta, lectura pública, y borra', async () => {
  const path = `${bidA}/f3-test.png`
  const sube = await fetch(`${url}/storage/v1/object/product-images/${path}`, {
    method: 'POST',
    headers: { apikey: anon, Authorization: `Bearer ${A.token}`, 'Content-Type': 'image/png', 'x-upsert': 'true' },
    body: PNG_1x1
  })
  afirmar(sube.ok, `upload HTTP ${sube.status}: ${(await sube.text()).slice(0, 160)}`)
  const pub = await fetch(`${url}/storage/v1/object/public/product-images/${path}`)
  afirmar(pub.status === 200, `lectura pública HTTP ${pub.status}`)
  const borra = await fetch(`${url}/storage/v1/object/product-images/${path}`, {
    method: 'DELETE',
    headers: { apikey: anon, Authorization: `Bearer ${A.token}` }
  })
  afirmar(borra.ok, `delete HTTP ${borra.status}`)
})

await comprobar('10. Storage real: A no puede subir a la carpeta de B', async () => {
  const r = await fetch(`${url}/storage/v1/object/product-images/${bidB}/intruso-f3.png`, {
    method: 'POST',
    headers: { apikey: anon, Authorization: `Bearer ${A.token}`, 'Content-Type': 'image/png' },
    body: PNG_1x1
  })
  const texto = await r.text()
  afirmar(r.status === 403 || r.status === 400, `esperado 403/400, llegó HTTP ${r.status}`)
  afirmar(/row-level security|Unauthorized|policy/i.test(texto), 'el rechazo debe ser por política RLS')
})

const verdes = resultados.filter(Boolean).length
console.log(`F3 REAL: ${verdes}/10 aserciones`)
console.log('Limpieza: ejecuta scripts/f3-limpieza.sql en el SQL Editor (borra los pedidos de prueba).')
process.exit(verdes === 10 ? 0 : 1)
