import { useEffect, useState, type FormEvent } from 'react'
import { eliminarCategoria, guardarCategoria, listarCategoriasAdmin } from './api'
import { categoriaSchema } from './schema'
import type { Categoria, Negocio } from '../catalogo/api'

export function SeccionCategorias({ negocio }: { negocio: Negocio }) {
  const [categorias, setCategorias] = useState<Categoria[] | null>(null)
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null)
  const [name, setName] = useState('')
  const [sort, setSort] = useState('0')
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    let activo = true
    listarCategoriasAdmin(negocio.id)
      .then((lista) => {
        if (activo) setCategorias(lista)
      })
      .catch((e: unknown) => {
        if (activo) setAviso(e instanceof Error ? e.message : 'Error inesperado')
      })
    return () => {
      activo = false
    }
  }, [negocio.id])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setAviso(null)
    const resultado = categoriaSchema.safeParse({ name, sort })
    if (!resultado.success) {
      setAviso(resultado.error.issues[0].message)
      return
    }
    try {
      await guardarCategoria(negocio.id, {
        id: editando === 'nuevo' ? undefined : (editando ?? undefined),
        name: resultado.data.name,
        sort: resultado.data.sort
      })
      setEditando(null)
      setCategorias(await listarCategoriasAdmin(negocio.id))
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'Error inesperado al guardar')
    }
  }

  async function eliminar(c: Categoria) {
    if (!window.confirm(`¿Eliminar la categoría "${c.name}"? Sus productos quedarán sin categoría.`)) return
    setAviso(null)
    try {
      await eliminarCategoria(c.id)
      setCategorias(await listarCategoriasAdmin(negocio.id))
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'Error inesperado al eliminar')
    }
  }

  if (!categorias) return <p role="status" className="mt-4 text-sm text-slate-600">Cargando categorías…</p>

  return (
    <section aria-label="Categorías" className="mt-4">
      <button
        type="button"
        onClick={() => {
          setEditando('nuevo')
          setName('')
          setSort('0')
          setAviso(null)
        }}
        className="rounded bg-marca px-3 py-1.5 text-sm font-medium text-white"
      >
        Nueva categoría
      </button>
      {aviso && (
        <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-2 text-sm text-red-900">
          {aviso}
        </p>
      )}
      {editando && (
        <form onSubmit={guardar} noValidate className="mt-4 flex flex-wrap items-end gap-3 rounded border border-slate-200 p-4">
          <div>
            <label htmlFor="cat-nombre" className="block text-sm font-medium">Nombre *</label>
            <input id="cat-nombre" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 rounded border border-slate-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="cat-sort" className="block text-sm font-medium">Orden</label>
            <input id="cat-sort" type="number" min="0" value={sort} onChange={(e) => setSort(e.target.value)} className="mt-1 w-24 rounded border border-slate-300 px-2 py-1.5" />
          </div>
          <button type="submit" className="rounded bg-marca px-4 py-2 text-sm font-medium text-white">Guardar</button>
          <button type="button" onClick={() => setEditando(null)} className="rounded border border-slate-300 px-4 py-2 text-sm">Cancelar</button>
        </form>
      )}
      <ul className="mt-4 space-y-2">
        {categorias.map((c) => (
          <li key={c.id} className="flex items-center justify-between rounded border border-slate-200 p-3 text-sm">
            <p>
              <span className="font-medium">{c.name}</span> <span className="text-slate-500">(orden {c.sort})</span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditando(c.id)
                  setName(c.name)
                  setSort(String(c.sort))
                  setAviso(null)
                }}
                className="rounded border border-slate-300 px-2 py-1"
              >
                Editar
              </button>
              <button type="button" onClick={() => eliminar(c)} className="rounded border border-red-300 px-2 py-1 text-red-700">
                Eliminar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
