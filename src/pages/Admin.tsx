import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AvisoError, Cargando } from '../components/Estados'
import { cerrarSesion } from '../features/auth/api'
import { obtenerNegocioAdmin } from '../features/admin/api'
import { SeccionAjustes } from '../features/admin/SeccionAjustes'
import { SeccionCategorias } from '../features/admin/SeccionCategorias'
import { SeccionPedidos } from '../features/admin/SeccionPedidos'
import { SeccionProductos } from '../features/admin/SeccionProductos'
import type { Negocio } from '../features/catalogo/api'

type Pestana = 'pedidos' | 'productos' | 'categorias' | 'ajustes'

const PESTANAS: { id: Pestana; nombre: string }[] = [
  { id: 'pedidos', nombre: 'Pedidos' },
  { id: 'productos', nombre: 'Productos' },
  { id: 'categorias', nombre: 'Categorías' },
  { id: 'ajustes', nombre: 'Ajustes' }
]

export default function Admin() {
  const { slug } = useParams()
  const [negocio, setNegocio] = useState<Negocio | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pestana, setPestana] = useState<Pestana>('pedidos')
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) return
    let activo = true
    obtenerNegocioAdmin(slug)
      .then((n) => {
        if (activo) setNegocio(n)
      })
      .catch((e: unknown) => {
        if (activo) setError(e instanceof Error ? e.message : 'Error inesperado al cargar el panel')
      })
    return () => {
      activo = false
    }
  }, [slug])

  async function salir() {
    try {
      await cerrarSesion()
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo cerrar la sesión')
    }
  }

  if (error) return <AvisoError mensaje={error} />
  if (!negocio || !slug) return <Cargando texto="Cargando panel…" />

  return (
    <main className="mx-auto max-w-4xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold" style={{ color: negocio.theme_color ?? '#047857' }}>
          Panel · {negocio.name}
        </h1>
        <div className="flex gap-3 text-sm">
          <Link to={`/b/${slug}`} className="underline">
            Ver catálogo
          </Link>
          <button type="button" onClick={salir} className="text-red-700 underline">
            Cerrar sesión
          </button>
        </div>
      </div>
      {aviso && (
        <p role="alert" className="mt-2 rounded border border-red-300 bg-red-50 p-2 text-sm text-red-900">
          {aviso}
        </p>
      )}
      <div role="tablist" aria-label="Secciones del panel" className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={`rounded px-3 py-1.5 text-sm font-medium ${pestana === p.id ? 'bg-marca text-white' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            {p.nombre}
          </button>
        ))}
      </div>
      {pestana === 'pedidos' && <SeccionPedidos negocio={negocio} />}
      {pestana === 'productos' && <SeccionProductos negocio={negocio} />}
      {pestana === 'categorias' && <SeccionCategorias negocio={negocio} />}
      {pestana === 'ajustes' && <SeccionAjustes negocio={negocio} onGuardado={setNegocio} />}
    </main>
  )
}
