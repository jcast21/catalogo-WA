import { useState, type FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { Qr } from '../components/Qr'
import { useCart } from '../features/carrito/context'
import { checkoutSchema } from '../features/carrito/schema'
import type { NegocioEstado } from '../features/catalogo/api'
import { crearPedido, type PedidoCreado } from '../features/pedido/api'
import { useOnline } from '../lib/conexion'
import { encolarPedido } from '../lib/db'
import { bs, fechaHora, tasaBs, usd } from '../lib/formato'

const claseInput = 'mt-1 w-full rounded border border-slate-300 px-3 py-2'

export default function Carrito() {
  const { slug } = useParams()
  const { catalogo, tasa } = useOutletContext<NegocioEstado>()
  const { items, totalUsd, cambiarQty, quitar, vaciar, aviso } = useCart()
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    delivery_type: 'pickup',
    address: '',
    customer_note: ''
  })
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [enviando, setEnviando] = useState(false)
  const [errorRpc, setErrorRpc] = useState<string | null>(null)
  const [pedido, setPedido] = useState<PedidoCreado | null>(null)
  const [encolado, setEncolado] = useState(false)
  const online = useOnline()

  // D-01: re-chequeo de stock al entrar al carrito con el catálogo vigente; el servidor re-valida al pedir.
  const problemas = new Map<string, string>()
  for (const i of items) {
    const p = catalogo.productos.find((x) => x.id === i.productId)
    if (!p) problemas.set(i.productId, 'Este producto ya no está disponible')
    else if (p.stock === 0) problemas.set(i.productId, `Agotado: ${p.name}`)
    else if (p.stock != null && i.qty > p.stock) problemas.set(i.productId, `Solo quedan ${p.stock} de ${p.name}`)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErrorRpc(null)
    const payload = {
      customer_name: form.customer_name,
      customer_phone: form.customer_phone,
      delivery_type: form.delivery_type as 'pickup' | 'delivery',
      address: form.delivery_type === 'delivery' ? form.address : undefined,
      customer_note: form.customer_note || undefined,
      items: items.map((i) => ({ product_id: i.productId, qty: i.qty }))
    }
    const resultado = checkoutSchema.safeParse(payload)
    if (!resultado.success) {
      const campos: Record<string, string> = {}
      for (const issue of resultado.error.issues) {
        const k = String(issue.path[0] ?? 'items')
        if (!campos[k]) campos[k] = issue.message
      }
      setErrores(campos)
      return
    }
    setErrores({})
    setEncolado(false)
    // Offline: encolar en el outbox y conservar el carrito; se envía solo al reconectar (D-01/F5).
    if (!online) {
      await encolarPedido(slug!, resultado.data)
      setEncolado(true)
      return
    }
    setEnviando(true)
    try {
      const creado = await crearPedido(slug!, resultado.data)
      setPedido(creado)
      vaciar()
    } catch (err) {
      setErrorRpc(err instanceof Error ? err.message : 'No se pudo crear el pedido')
    } finally {
      setEnviando(false)
    }
  }

  if (pedido && slug) return <Confirmacion pedido={pedido} slug={slug} />

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h2 className="text-2xl font-bold text-marca">Tu carrito</h2>
      {encolado && (
        <p role="status" className="mt-2 rounded border border-emerald-300 bg-emerald-50 p-2 text-sm text-emerald-900">
          Sin conexión: tu pedido quedó guardado y se enviará automáticamente al reconectar. Tu carrito se conserva.
        </p>
      )}
      {aviso && (
        <p role="alert" className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
          {aviso}
        </p>
      )}
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">
          Tu carrito está vacío.{' '}
          <Link to={`/b/${slug}`} className="underline">
            Volver al catálogo
          </Link>
        </p>
      ) : (
        <>
          <ul className="mt-4 space-y-2">
            {items.map((i) => (
              <li key={i.productId} className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 p-3">
                <div>
                  <p className="font-medium">{i.name}</p>
                  <p className="text-sm text-slate-600">
                    {usd(i.priceUsd)} c/u · {bs(i.priceUsd * i.qty * tasa.value)}
                  </p>
                  {problemas.has(i.productId) && (
                    <p role="alert" className="text-sm text-red-700">
                      {problemas.get(i.productId)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor={`qty-${i.productId}`} className="sr-only">
                    Cantidad de {i.name}
                  </label>
                  <input
                    id={`qty-${i.productId}`}
                    type="number"
                    min={1}
                    max={99}
                    value={i.qty}
                    onChange={(e) => cambiarQty(i.productId, Number(e.target.value))}
                    className="w-20 rounded border border-slate-300 px-2 py-1"
                  />
                  <button type="button" onClick={() => quitar(i.productId)} className="text-sm text-red-700 underline">
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-lg font-semibold">
            Total: {usd(totalUsd)} · {bs(totalUsd * tasa.value)}
          </p>
          <p className="text-xs text-slate-500">
            El total final se calcula en el servidor con la tasa vigente al confirmar.
          </p>

          <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
            <h3 className="text-lg font-semibold">Datos del pedido</h3>
            <div>
              <label htmlFor="nombre" className="block text-sm font-medium">
                Nombre *
              </label>
              <input
                id="nombre"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                aria-invalid={!!errores.customer_name}
                aria-describedby={errores.customer_name ? 'err-nombre' : undefined}
                className={claseInput}
              />
              {errores.customer_name && (
                <p id="err-nombre" role="alert" className="mt-1 text-sm text-red-700">
                  {errores.customer_name}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="telefono" className="block text-sm font-medium">
                Teléfono (Venezuela) *
              </label>
              <input
                id="telefono"
                inputMode="tel"
                placeholder="04141234567"
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                aria-invalid={!!errores.customer_phone}
                aria-describedby={errores.customer_phone ? 'err-telefono' : undefined}
                className={claseInput}
              />
              {errores.customer_phone && (
                <p id="err-telefono" role="alert" className="mt-1 text-sm text-red-700">
                  {errores.customer_phone}
                </p>
              )}
            </div>
            <fieldset>
              <legend className="text-sm font-medium">Entrega *</legend>
              <div className="mt-1 flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="entrega"
                    value="pickup"
                    checked={form.delivery_type === 'pickup'}
                    onChange={() => setForm({ ...form, delivery_type: 'pickup' })}
                  />
                  Retiro en el negocio
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="entrega"
                    value="delivery"
                    checked={form.delivery_type === 'delivery'}
                    onChange={() => setForm({ ...form, delivery_type: 'delivery' })}
                  />
                  Delivery
                </label>
              </div>
            </fieldset>
            {form.delivery_type === 'delivery' && (
              <div>
                <label htmlFor="direccion" className="block text-sm font-medium">
                  Dirección *
                </label>
                <input
                  id="direccion"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  aria-invalid={!!errores.address}
                  aria-describedby={errores.address ? 'err-direccion' : undefined}
                  className={claseInput}
                />
                {errores.address && (
                  <p id="err-direccion" role="alert" className="mt-1 text-sm text-red-700">
                    {errores.address}
                  </p>
                )}
              </div>
            )}
            <div>
              <label htmlFor="nota" className="block text-sm font-medium">
                Nota (opcional)
              </label>
              <textarea
                id="nota"
                rows={2}
                value={form.customer_note}
                onChange={(e) => setForm({ ...form, customer_note: e.target.value })}
                className={claseInput}
              />
            </div>
            {errores.items && (
              <p role="alert" className="text-sm text-red-700">
                {errores.items}
              </p>
            )}
            {errorRpc && (
              <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
                {errorRpc}
              </p>
            )}
            <button
              type="submit"
              disabled={enviando || problemas.size > 0}
              className="rounded bg-marca px-4 py-2 font-medium text-white disabled:bg-slate-300"
            >
              {enviando ? 'Enviando…' : 'Confirmar pedido'}
            </button>
          </form>
        </>
      )}
    </main>
  )
}

function Confirmacion({ pedido, slug }: { pedido: PedidoCreado; slug: string }) {
  const [copiado, setCopiado] = useState(false)
  const [mostrarTexto, setMostrarTexto] = useState(false)
  const mensaje = decodeURIComponent(pedido.whatsapp_url.split('?text=')[1] ?? '')
  const linkSeguimiento = `${window.location.origin}/b/${slug}/pedido/${pedido.code}`

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje)
      setCopiado(true)
    } catch {
      setMostrarTexto(true)
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h2 className="text-2xl font-bold text-marca">¡Pedido creado!</h2>
      <p className="mt-1 text-sm text-slate-600">
        Código: <strong>{pedido.code}</strong>
      </p>
      <ul className="mt-4 space-y-1 text-sm">
        <li>
          Total: <strong>{usd(Number(pedido.total_usd))}</strong> · {bs(Number(pedido.total_bs))}
        </li>
        <li>
          Tasa: {pedido.rate_source} Bs {tasaBs(Number(pedido.rate_value))} ({fechaHora(pedido.rate_fetched_at)})
        </li>
      </ul>
      {pedido.rate_stale && (
        <p role="alert" className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
          La tasa usada tiene más de 24 horas; el total en Bs quedó congelado con ese valor.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href={pedido.whatsapp_url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded bg-marca px-4 py-2 font-medium text-white"
        >
          Enviar por WhatsApp
        </a>
        <button type="button" onClick={copiar} className="rounded border border-slate-300 px-4 py-2 font-medium">
          {copiado ? 'Mensaje copiado' : 'Copiar mensaje'}
        </button>
      </div>
      {mostrarTexto && (
        <textarea
          readOnly
          rows={10}
          value={mensaje}
          aria-label="Mensaje del pedido para copiar manualmente"
          className="mt-3 w-full rounded border border-slate-300 p-2 text-sm"
        />
      )}
      <section className="mt-6" aria-labelledby="seguimiento">
        <h3 id="seguimiento" className="text-lg font-semibold">
          Seguimiento
        </h3>
        <Link to={`/b/${slug}/pedido/${pedido.code}`} className="mt-1 block break-all text-sm underline">
          {linkSeguimiento}
        </Link>
        <Qr texto={linkSeguimiento} alt={`QR de seguimiento del pedido ${pedido.code}`} />
        <p className="mt-2 text-sm text-slate-600">
          Guarda el código: para ver el estado necesitarás los últimos 4 dígitos del teléfono.
        </p>
      </section>
    </main>
  )
}
