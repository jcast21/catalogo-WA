import { describe, expect, it, vi } from 'vitest'
import {
  construirMensajeHtml,
  escaparHtml,
  fechaCaracas,
  manejarNotify,
  parsearWebhook,
  type DependenciasNotify,
  type PedidoCompleto
} from '../functions/notify-owner/logica'

const completo: PedidoCompleto = {
  pedido: {
    id: 'o-1',
    business_id: 'b-1',
    code: 'BODE-ABC234',
    customer_name: 'Ana <Pérez>',
    customer_phone: '584141234567',
    customer_note: 'sin cebolla',
    delivery_type: 'delivery',
    address: 'Av. Bolívar',
    total_usd: 3,
    total_bs: 300,
    rate_value: 100,
    rate_source: 'oficial',
    rate_fetched_at: '2026-12-25T14:00:00Z'
  },
  items: [{ name_snapshot: 'Harina PAN', qty: 2, subtotal_usd: 3 }],
  negocio: { name: 'Bodega Demo', slug: 'bodega-demo', telegram_chat_id: '12345' }
}

const webhookBody = { type: 'INSERT', table: 'orders', record: completo.pedido }

function deps(extra: Partial<DependenciasNotify> = {}): DependenciasNotify {
  return {
    webhookSecret: 'secreto-webhook',
    appUrl: 'https://app.test',
    fetchPedidoCompleto: vi.fn(async () => completo),
    enviarTelegram: vi.fn(async () => ({ ok: true })),
    registrarFallo: vi.fn(async () => {}),
    ...extra
  }
}

function peticion(body: unknown, secreto = 'secreto-webhook', metodo = 'POST'): Request {
  return new Request('https://func.test/notify-owner', {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'x-webhook-secret': secreto },
    body: metodo === 'POST' ? JSON.stringify(body) : undefined
  })
}

interface CuerpoNotify {
  ok?: boolean
  ignorado?: boolean
  omitido?: string
  error?: string
}

async function cuerpo(r: Response): Promise<CuerpoNotify> {
  return (await r.json()) as CuerpoNotify
}

describe('notify-owner: helpers', () => {
  it('escaparHtml neutraliza caracteres peligrosos', () => {
    expect(escaparHtml('<b>&"')).toBe('&lt;b&gt;&amp;&quot;')
  })

  it('construirMensajeHtml incluye code, items, totales, tasa, cliente y link; escapa el nombre', () => {
    const html = construirMensajeHtml(completo, 'https://app.test/b/bodega-demo/admin')
    expect(html).toContain('<b>Pedido BODE-ABC234</b> — Bodega Demo')
    expect(html).toContain('2 x Harina PAN — $3.00')
    expect(html).toContain('<b>Total:</b> $3.00  |  Bs 300.00')
    expect(html).toContain('<b>Tasa:</b> oficial Bs 100')
    expect(html).toContain('(25/12/2026 10:00)')
    expect(html).toContain('Ana &lt;Pérez&gt;')
    expect(html).toContain('<a href="https://app.test/b/bodega-demo/admin">Ver en el panel</a>')
  })

  it('fechaCaracas convierte a hora de Venezuela (UTC-4) y tolera fechas inválidas', () => {
    expect(fechaCaracas('2026-12-25T14:00:00Z')).toBe('25/12/2026 10:00')
    expect(fechaCaracas('2026-12-26T03:30:00Z')).toBe('25/12/2026 23:30')
    expect(fechaCaracas('no-es-fecha')).toBe('no-es-fecha')
  })

  it('parsearWebhook acepta INSERT de orders y rechaza otros eventos', () => {
    expect(parsearWebhook(webhookBody)?.code).toBe('BODE-ABC234')
    expect(parsearWebhook({ type: 'UPDATE', table: 'orders', record: completo.pedido })).toBeNull()
    expect(parsearWebhook({ type: 'INSERT', table: 'products', record: {} })).toBeNull()
    expect(parsearWebhook({ type: 'INSERT', table: 'orders', record: { id: 'x' } })).toBeNull()
    expect(parsearWebhook(null)).toBeNull()
  })
})

describe('notify-owner: handler', () => {
  it('405 si no es POST y 401 si el secreto no coincide', async () => {
    expect((await manejarNotify(peticion(webhookBody, 'secreto-webhook', 'GET'), deps())).status).toBe(405)
    expect((await manejarNotify(peticion(webhookBody, 'otro'), deps())).status).toBe(401)
  })

  it('ignora eventos que no son INSERT de orders (200 ignorado)', async () => {
    const r = await manejarNotify(peticion({ type: 'UPDATE', table: 'orders', record: {} }), deps())
    expect(r.status).toBe(200)
    expect((await cuerpo(r)).ignorado).toBe(true)
  })

  it('camino feliz: envía el HTML al chat del negocio', async () => {
    const d = deps()
    const r = await manejarNotify(peticion(webhookBody), d)
    expect(r.status).toBe(200)
    expect((await cuerpo(r)).ok).toBe(true)
    expect(d.enviarTelegram).toHaveBeenCalledTimes(1)
    const [chatId, html] = vi.mocked(d.enviarTelegram).mock.calls[0]
    expect(chatId).toBe('12345')
    expect(html).toContain('BODE-ABC234')
  })

  it('omite sin fallo si el negocio no tiene telegram_chat_id', async () => {
    const sinTelegram = { ...completo, negocio: { ...completo.negocio, telegram_chat_id: null } }
    const d = deps({ fetchPedidoCompleto: vi.fn(async () => sinTelegram) })
    const r = await manejarNotify(peticion(webhookBody), d)
    expect((await cuerpo(r)).omitido).toBe('sin telegram')
    expect(d.enviarTelegram).not.toHaveBeenCalled()
    expect(d.registrarFallo).not.toHaveBeenCalled()
  })

  it('registra el fallo si Telegram rechaza', async () => {
    const d = deps({ enviarTelegram: vi.fn(async () => ({ ok: false, error: 'HTTP 400' })) })
    const r = await manejarNotify(peticion(webhookBody), d)
    expect((await cuerpo(r)).ok).toBe(false)
    expect(d.registrarFallo).toHaveBeenCalledWith('b-1', 'o-1', expect.stringContaining('telegram'))
  })

  it('registra el fallo si el pedido no se encuentra', async () => {
    const d = deps({ fetchPedidoCompleto: vi.fn(async () => null) })
    const r = await manejarNotify(peticion(webhookBody), d)
    expect((await cuerpo(r)).ok).toBe(false)
    expect(d.registrarFallo).toHaveBeenCalledWith('b-1', 'o-1', 'pedido no encontrado')
  })
})
