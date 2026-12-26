import { useEffect, useState } from 'react'
import { Link, Outlet, useParams } from 'react-router'
import { AvisoError, Cargando } from '../../components/Estados'
import { guardarCatalogo, leerCatalogoCache } from '../../lib/db'
import { fechaHora, tasaBs } from '../../lib/formato'
import { CartProvider } from '../carrito/CartProvider'
import { useCart } from '../carrito/context'
import { obtenerCatalogo, obtenerNegocio, obtenerTasa, type NegocioEstado, type Tasa } from './api'

export default function NegocioLayout() {
  const { slug } = useParams()
  const [cargado, setCargado] = useState<{ slug: string; estado: NegocioEstado; deCache: boolean } | null>(null)
  const [error, setError] = useState<{ slug: string; mensaje: string } | null>(null)

  useEffect(() => {
    if (!slug) return
    let vivo = true
    ;(async () => {
      try {
        const negocio = await obtenerNegocio(slug)
        const [catalogo, tasa] = await Promise.all([obtenerCatalogo(negocio.id), obtenerTasa(negocio)])
        if (!vivo) return
        setCargado({ slug, estado: { negocio, catalogo, tasa }, deCache: false })
        void guardarCatalogo(slug, negocio, catalogo, tasa)
      } catch (e) {
        // Solo sin red se intenta el catálogo guardado en Dexie; con red se muestra el error real.
        if (!navigator.onLine) {
          const cache = await leerCatalogoCache(slug)
          if (!vivo) return
          if (cache) {
            setCargado({ slug, estado: { negocio: cache.negocio, catalogo: cache.catalogo, tasa: cache.tasa }, deCache: true })
            return
          }
        }
        if (vivo) setError({ slug, mensaje: e instanceof Error ? e.message : 'Error inesperado al cargar el negocio' })
      }
    })()
    return () => {
      vivo = false
    }
  }, [slug])

  const estado = cargado && cargado.slug === slug ? cargado.estado : null
  const deCache = cargado && cargado.slug === slug ? cargado.deCache : false
  const errorActual = error && error.slug === slug ? error.mensaje : null

  if (errorActual) return <AvisoError mensaje={errorActual} />
  if (!estado || !slug) return <Cargando texto="Cargando catálogo…" />

  return (
    <CartProvider slug={slug} productos={estado.catalogo.productos}>
      <div className="min-h-screen bg-white">
        <header className="border-b-4 border-slate-200 p-4" style={{ borderTopColor: estado.negocio.theme_color ?? '#047857' }}>
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <h1 className="text-xl font-bold" style={{ color: estado.negocio.theme_color ?? '#047857' }}>
              {estado.negocio.name}
            </h1>
            <nav aria-label="Navegación del negocio" className="flex gap-3 text-sm">
              <Link to={`/b/${slug}`} className="underline">
                Catálogo
              </Link>
              <CarritoLink slug={slug} />
            </nav>
          </div>
          <TasaInfo tasa={estado.tasa} />
          {deCache && (
            <p role="status" className="mx-auto mt-1 max-w-3xl text-xs text-slate-500">
              Mostrando el catálogo guardado en este dispositivo (sin conexión).
            </p>
          )}
        </header>
        <Outlet context={estado} />
      </div>
    </CartProvider>
  )
}

function CarritoLink({ slug }: { slug: string }) {
  const { unidades } = useCart()
  return (
    <Link to={`/b/${slug}/carrito`} className="underline">
      Carrito{unidades > 0 ? ` (${unidades})` : ''}
    </Link>
  )
}

function TasaInfo({ tasa }: { tasa: Tasa }) {
  return (
    <div className="mx-auto mt-2 max-w-3xl text-sm text-slate-700">
      <p>
        Tasa: <strong>{tasa.source}</strong> Bs {tasaBs(tasa.value)}
        {tasa.source === 'manual' ? ' (configurada por el negocio)' : ` (${fechaHora(tasa.fetchedAt)})`}
      </p>
      {tasa.stale && (
        <p role="alert" className="mt-1 rounded border border-amber-300 bg-amber-50 p-2 text-amber-900">
          La tasa tiene más de 24 horas. El pedido se calculará con este valor hasta que se actualice.
        </p>
      )}
    </div>
  )
}
