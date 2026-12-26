// Entry Deno de notify-owner. verify_jwt = false: se autentica con x-webhook-secret propio.
// La service_role key se usa SOLO aquí para leer el pedido y escribir notify_log (regla 7).
// Database Webhook: AFTER INSERT en orders → esta función (scripts/f5-webhook.sql).
import { manejarNotify, type PedidoCompleto } from './logica.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const WEBHOOK_SECRET = Deno.env.get('WEBHOOK_SECRET')
const TELEGRAM_BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''
const APP_URL = Deno.env.get('APP_URL')

const cabeceras = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json'
}

async function getJson(path: string): Promise<unknown> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: cabeceras })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return await r.json()
}

async function fetchPedidoCompleto(orderId: string): Promise<PedidoCompleto | null> {
  const pedidos = (await getJson(`orders?id=eq.${orderId}&select=*`)) as Record<string, unknown>[]
  if (!pedidos.length) return null
  const pedido = pedidos[0]
  const items = (await getJson(`order_items?order_id=eq.${orderId}&select=name_snapshot,qty,subtotal_usd`)) as PedidoCompleto['items']
  const negocios = (await getJson(`businesses?id=eq.${pedido.business_id}&select=name,slug,telegram_chat_id`)) as Record<string, unknown>[]
  if (!negocios.length) return null
  const negocio = negocios[0]
  return {
    pedido: pedido as unknown as PedidoCompleto['pedido'],
    items,
    negocio: {
      name: String(negocio.name),
      slug: String(negocio.slug),
      telegram_chat_id: negocio.telegram_chat_id == null ? null : String(negocio.telegram_chat_id)
    }
  }
}

async function enviarTelegram(chatId: string, html: string): Promise<{ ok: boolean; error?: string }> {
  const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true })
  })
  const data = await r.json().catch(() => null)
  if (!r.ok || !data?.ok) return { ok: false, error: `HTTP ${r.status}: ${JSON.stringify(data).slice(0, 160)}` }
  return { ok: true }
}

async function registrarFallo(businessId: string, orderId: string, error: string): Promise<void> {
  await fetch(`${SUPABASE_URL}/rest/v1/notify_log`, {
    method: 'POST',
    headers: cabeceras,
    body: JSON.stringify({ business_id: businessId, order_id: orderId, error })
  }).catch(() => { /* no romper el webhook si el log falla */ })
}

Deno.serve((req: Request) =>
  manejarNotify(req, { webhookSecret: WEBHOOK_SECRET, appUrl: APP_URL, fetchPedidoCompleto, enviarTelegram, registrarFallo })
)
