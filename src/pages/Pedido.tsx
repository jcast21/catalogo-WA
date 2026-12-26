import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { obtenerEstadoPedido, type EstadoPedido } from '../features/pedido/api'
import { bs, fechaHora, tasaBs, usd } from '../lib/formato'

const etiquetas: Record<EstadoPedido['status'], string> = {
  nuevo: 'Nuevo',
  confirmado: 'Confirmado',
  pagado: 'Pagado',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
}

export default function Pedido() {
  const { slug, code } = useParams()
  const [last4, setLast4] = useState('')
  const [estado, setEstado] = useState<EstadoPedido | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function consultar(e: FormEvent) {
    e.preventDefault()
    if (!/^[0-9]{4}$/.test(last4)) {
      setError('Ingresa los 4 últimos dígitos del teléfono')
      return
    }
    setCargando(true)
    setError(null)
    try {
      setEstado(await obtenerEstadoPedido(code!, last4))
    } catch (err) {
      setEstado(null)
      setError(err instanceof Error ? err.message : 'Error inesperado al consultar el pedido')
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h2 className="text-2xl font-bold text-marca">Pedido {code}</h2>
      <form onSubmit={consultar} className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="last4" className="block text-sm font-medium">
            Últimos 4 dígitos del teléfono
          </label>
          <input
            id="last4"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
            className="mt-1 w-32 rounded border border-slate-300 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={cargando}
          className="rounded bg-marca px-4 py-2 font-medium text-white disabled:bg-slate-300"
        >
          {cargando ? 'Consultando…' : 'Ver estado'}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      )}
      {estado && (
        <section aria-label="Estado del pedido" className="mt-6 rounded border border-slate-200 p-4 text-sm">
          <p>
            Estado: <strong>{etiquetas[estado.status]}</strong>
          </p>
          <p className="mt-1">
            Total: {usd(Number(estado.total_usd))} · {bs(Number(estado.total_bs))}
          </p>
          <p className="mt-1">
            Tasa: {estado.rate_source} Bs {tasaBs(Number(estado.rate_value))} ({fechaHora(estado.rate_fetched_at)})
          </p>
          <p className="mt-1 text-slate-600">Creado: {fechaHora(estado.created_at)}</p>
        </section>
      )}
      <Link to={`/b/${slug}`} className="mt-4 inline-block text-sm underline">
        Volver al catálogo
      </Link>
    </main>
  )
}
