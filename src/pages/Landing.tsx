import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AvisoError, Cargando } from '../components/Estados'
import { listarNegocios, type Negocio } from '../features/catalogo/api'

export default function Landing() {
  const [negocios, setNegocios] = useState<Pick<Negocio, 'slug' | 'name' | 'theme_color'>[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    listarNegocios()
      .then((lista) => {
        if (vivo) setNegocios(lista)
      })
      .catch((e: unknown) => {
        if (vivo) setError(e instanceof Error ? e.message : 'Error inesperado al cargar los negocios')
      })
    return () => {
      vivo = false
    }
  }, [])

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-bold text-marca">Catálogo VE</h1>
      <p className="mt-2 text-slate-700">
        Catálogos con precios en USD y su equivalente en Bs a la tasa del día. Pedidos por WhatsApp.
      </p>
      <h2 className="mt-6 text-lg font-semibold">Negocios</h2>
      {error && <AvisoError mensaje={error} />}
      {!error && negocios === null && <Cargando />}
      {negocios && negocios.length === 0 && (
        <p className="mt-2 text-sm text-slate-600">Aún no hay negocios disponibles.</p>
      )}
      <ul className="mt-2 space-y-2">
        {negocios?.map((n) => (
          <li key={n.slug}>
            <Link
              to={`/b/${n.slug}`}
              className="block rounded border border-slate-200 p-3 font-medium underline"
              style={{ color: n.theme_color ?? '#047857' }}
            >
              {n.name}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
