import { useEffect, useState } from 'react'
import { ESTADOS, METODOS_PAGO, cambiarEstado, listarPedidos, marcarPagado, type EstadoPedido, type Pedido } from './api'
import type { Negocio } from '../catalogo/api'
import { descargarCsv, pedidosACsv } from '../../lib/csv'
import { bs, fechaHora, usd } from '../../lib/formato'

const ETIQUETAS: Record<EstadoPedido, string> = {
  nuevo: 'Nuevo',
  confirmado: 'Confirmado',
  pagado: 'Pagado',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
}

export function SeccionPedidos({ negocio }: { negocio: Negocio }) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [busqueda, setBusqueda] = useState('')
  const [pagando, setPagando] = useState<string | null>(null)
  const [metodo, setMetodo] = useState<string>(METODOS_PAGO[0])
  const [referencia, setReferencia] = useState('')

  useEffect(() => {
    let activo = true
    listarPedidos(negocio.id)
      .then((lista) => {
        if (activo) setPedidos(lista)
      })
      .catch((e: unknown) => {
        if (activo) setError(e instanceof Error ? e.message : 'Error inesperado')
      })
    return () => {
      activo = false
    }
  }, [negocio.id])

  async function recargar() {
    try {
      setPedidos(await listarPedidos(negocio.id))
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Error inesperado')
    }
  }

  async function cambiar(p: Pedido, estado: EstadoPedido) {
    setAviso(null)
    try {
      await cambiarEstado(p.id, estado)
      await recargar()
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Error inesperado')
    }
  }

  async function pagar(p: Pedido) {
    setAviso(null)
    if (!referencia.trim()) {
      setAviso('La referencia de pago es obligatoria')
      return
    }
    try {
      await marcarPagado(p.id, metodo, referencia.trim())
      setPagando(null)
      setReferencia('')
      await recargar()
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Error inesperado')
    }
  }

  const visibles = (pedidos ?? []).filter((p) => {
    if (filtroEstado !== 'todos' && p.status !== filtroEstado) return false
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return p.code.toLowerCase().includes(q) || p.customer_name.toLowerCase().includes(q) || p.customer_phone.includes(q)
  })

  if (error) return <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>
  if (!pedidos) return <p role="status" className="mt-4 text-sm text-slate-600">Cargando pedidos…</p>

  return (
    <section aria-label="Pedidos" className="mt-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="filtro-estado" className="block text-sm font-medium">
            Estado
          </label>
          <select
            id="filtro-estado"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="mt-1 rounded border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="todos">Todos</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>
                {ETIQUETAS[e]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="buscar-pedido" className="block text-sm font-medium">
            Buscar (código, nombre o teléfono)
          </label>
          <input
            id="buscar-pedido"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="mt-1 rounded border border-slate-300 px-2 py-1.5 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => descargarCsv(`pedidos-${negocio.slug}.csv`, pedidosACsv(visibles))}
          className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium"
        >
          Exportar CSV
        </button>
      </div>
      {aviso && (
        <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-2 text-sm text-red-900">
          {aviso}
        </p>
      )}
      {visibles.length === 0 && <p className="mt-4 text-sm text-slate-600">No hay pedidos con este filtro.</p>}
      <ul className="mt-4 space-y-3">
        {visibles.map((p) => (
          <li key={p.id} className="rounded border border-slate-200 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                {p.code} · {p.customer_name} · {p.customer_phone}
              </p>
              <p className="text-xs text-slate-500">{fechaHora(p.created_at)}</p>
            </div>
            <p className="mt-1">
              {usd(Number(p.total_usd))} · {bs(Number(p.total_bs))} · {p.delivery_type === 'delivery' ? `Delivery: ${p.address ?? ''}` : 'Retiro'}
              {p.payment_reference && ` · Ref: ${p.payment_reference} (${p.payment_method ?? ''})`}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor={`estado-${p.id}`} className="sr-only">
                Estado del pedido {p.code}
              </label>
              <select
                id={`estado-${p.id}`}
                value={p.status}
                onChange={(e) => cambiar(p, e.target.value as EstadoPedido)}
                className="rounded border border-slate-300 px-2 py-1"
              >
                {ESTADOS.map((e) => (
                  <option key={e} value={e}>
                    {ETIQUETAS[e]}
                  </option>
                ))}
              </select>
              {p.status !== 'pagado' && (
                <button
                  type="button"
                  onClick={() => {
                    setPagando(pagando === p.id ? null : p.id)
                    setReferencia('')
                    setAviso(null)
                  }}
                  className="rounded border border-slate-300 px-2 py-1"
                >
                  Marcar pagado
                </button>
              )}
            </div>
            {pagando === p.id && (
              <div className="mt-2 flex flex-wrap items-end gap-2 rounded bg-slate-50 p-2">
                <div>
                  <label htmlFor={`metodo-${p.id}`} className="block text-xs font-medium">
                    Método *
                  </label>
                  <select
                    id={`metodo-${p.id}`}
                    value={metodo}
                    onChange={(e) => setMetodo(e.target.value)}
                    className="mt-1 rounded border border-slate-300 px-2 py-1"
                  >
                    {METODOS_PAGO.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`ref-${p.id}`} className="block text-xs font-medium">
                    Referencia *
                  </label>
                  <input
                    id={`ref-${p.id}`}
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    className="mt-1 rounded border border-slate-300 px-2 py-1"
                  />
                </div>
                <button type="button" onClick={() => pagar(p)} className="rounded bg-marca px-3 py-1.5 text-white">
                  Confirmar pago
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
