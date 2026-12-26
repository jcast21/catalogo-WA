// Lógica pura de notify-owner, agnóstica de plataforma (Request/Response estándar).
// Se prueba en Node/vitest sin Deno; index.ts inyecta las dependencias reales.

export interface PedidoWebhook {
  id: string
  business_id: string
  code: string
  customer_name: string
  customer_phone: string
  customer_note: string | null
  delivery_type: 'pickup' | 'delivery'
  address: string | null
  total_usd: number
  total_bs: number
  rate_value: number
  rate_source: string
  rate_fetched_at: string
}

export interface ItemPedido {
  name_snapshot: string
  qty: number
  subtotal_usd: number
}

export interface NegocioNotify {
  name: string
  slug: string
  telegram_chat_id: string | null
}

export interface PedidoCompleto {
  pedido: PedidoWebhook
  items: ItemPedido[]
  negocio: NegocioNotify
}

export function escaparHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function money(n: number): string {
  return Number(n).toFixed(2)
}

// Fecha de la tasa en hora de Caracas (DD/MM/YYYY HH:mm), igual que el mensaje de WhatsApp.
export function fechaCaracas(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const partes = new Intl.DateTimeFormat('es-VE', {
    timeZone: 'America/Caracas',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(d)
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? ''
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`
}

// Mensaje HTML para Telegram con code, items, totales USD/Bs, tasa, cliente y link al panel.
export function construirMensajeHtml(c: PedidoCompleto, panelUrl: string | null): string {
  const { pedido, items, negocio } = c
  const lineasItems = items
    .map((i) => `${i.qty} x ${escaparHtml(i.name_snapshot)} — $${money(i.subtotal_usd)}`)
    .join('\n')
  const entrega = pedido.delivery_type === 'delivery'
    ? `delivery ${escaparHtml(pedido.address ?? '')}`
    : 'pickup'
  const partes = [
    `<b>Pedido ${escaparHtml(pedido.code)}</b> — ${escaparHtml(negocio.name)}`,
    lineasItems,
    `<b>Total:</b> $${money(pedido.total_usd)}  |  Bs ${money(pedido.total_bs)}`,
    `<b>Tasa:</b> ${escaparHtml(pedido.rate_source)} Bs ${Number(pedido.rate_value)} (${escaparHtml(fechaCaracas(pedido.rate_fetched_at))})`,
    `<b>Entrega:</b> ${entrega}`,
    `<b>Cliente:</b> ${escaparHtml(pedido.customer_name)} · Tel: ${escaparHtml(pedido.customer_phone)}`
  ]
  if (pedido.customer_note) partes.push(`<b>Nota:</b> ${escaparHtml(pedido.customer_note)}`)
  if (panelUrl) partes.push(`<a href="${escaparHtml(panelUrl)}">Ver en el panel</a>`)
  return partes.join('\n')
}

// Valida el payload del Database Webhook (INSERT en orders). Devuelve el record o null.
export function parsearWebhook(body: unknown): PedidoWebhook | null {
  if (typeof body !== 'object' || body === null) return null
  const b = body as Record<string, unknown>
  if (b.type !== 'INSERT' || b.table !== 'orders') return null
  const record = b.record
  if (typeof record !== 'object' || record === null) return null
  const r = record as Record<string, unknown>
  if (typeof r.id !== 'string' || typeof r.business_id !== 'string' || typeof r.code !== 'string') return null
  return r as unknown as PedidoWebhook
}

export interface DependenciasNotify {
  webhookSecret: string | undefined
  appUrl: string | undefined
  fetchPedidoCompleto: (orderId: string) => Promise<PedidoCompleto | null>
  enviarTelegram: (chatId: string, html: string) => Promise<{ ok: boolean; error?: string }>
  registrarFallo: (businessId: string, orderId: string, error: string) => Promise<void>
}

export async function manejarNotify(req: Request, deps: DependenciasNotify): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json({ ok: false, error: 'método no permitido' }, { status: 405 })
  }
  const secreto = req.headers.get('x-webhook-secret')
  if (!deps.webhookSecret || secreto !== deps.webhookSecret) {
    return Response.json({ ok: false, error: 'no autorizado' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'payload inválido' }, { status: 400 })
  }
  const record = parsearWebhook(body)
  if (!record) {
    // Eventos que no son INSERT de orders se ignoran sin error (el webhook no debe reintentar).
    return Response.json({ ok: true, ignorado: true })
  }

  let completo: PedidoCompleto | null
  try {
    completo = await deps.fetchPedidoCompleto(record.id)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'error desconocido'
    await deps.registrarFallo(record.business_id, record.id, `fetch pedido: ${msg}`)
    return Response.json({ ok: false, error: 'fetch pedido' })
  }
  if (!completo) {
    await deps.registrarFallo(record.business_id, record.id, 'pedido no encontrado')
    return Response.json({ ok: false, error: 'pedido no encontrado' })
  }
  if (!completo.negocio.telegram_chat_id) {
    // Sin Telegram configurado: no es un fallo, se omite.
    return Response.json({ ok: true, omitido: 'sin telegram' })
  }

  const panelUrl = deps.appUrl ? `${deps.appUrl}/b/${completo.negocio.slug}/admin` : null
  const html = construirMensajeHtml(completo, panelUrl)
  const { ok, error } = await deps.enviarTelegram(completo.negocio.telegram_chat_id, html)
  if (!ok) {
    await deps.registrarFallo(record.business_id, record.id, `telegram: ${error ?? 'error'}`)
    return Response.json({ ok: false, error: 'telegram' })
  }
  return Response.json({ ok: true })
}
