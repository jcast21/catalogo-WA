import { useEffect, useState, type FormEvent } from 'react'
import {
  borrarImagen,
  eliminarProducto,
  guardarProducto,
  listarCategoriasAdmin,
  listarProductosAdmin,
  subirImagen,
  urlImagen,
  type ProductoAdmin
} from './api'
import { productoSchema } from './schema'
import type { Categoria, Negocio } from '../catalogo/api'
import { comprimirWebP } from '../../lib/imagen'
import { usd } from '../../lib/formato'

const FORM_VACIO = {
  name: '',
  description: '',
  price_usd: '',
  category_id: '',
  unit: 'unidad',
  stock: '',
  is_active: true,
  sort: '0'
}

export function SeccionProductos({ negocio }: { negocio: Negocio }) {
  const [productos, setProductos] = useState<ProductoAdmin[] | null>(null)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [imagenActual, setImagenActual] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true
    Promise.all([listarProductosAdmin(negocio.id), listarCategoriasAdmin(negocio.id)])
      .then(([prods, cats]) => {
        if (activo) {
          setProductos(prods)
          setCategorias(cats)
        }
      })
      .catch((e: unknown) => {
        if (activo) setError(e instanceof Error ? e.message : 'Error inesperado')
      })
    return () => {
      activo = false
    }
  }, [negocio.id])

  async function recargar() {
    setProductos(await listarProductosAdmin(negocio.id))
  }

  function abrirNuevo() {
    setEditando('nuevo')
    setForm(FORM_VACIO)
    setArchivo(null)
    setImagenActual(null)
    setAviso(null)
  }

  function abrirEdicion(p: ProductoAdmin) {
    setEditando(p.id)
    setForm({
      name: p.name,
      description: p.description ?? '',
      price_usd: String(p.price_usd),
      category_id: p.category_id ?? '',
      unit: p.unit,
      stock: p.stock == null ? '' : String(p.stock),
      is_active: p.is_active,
      sort: String(p.sort)
    })
    setArchivo(null)
    setImagenActual(p.image_path)
    setAviso(null)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setAviso(null)
    const resultado = productoSchema.safeParse(form)
    if (!resultado.success) {
      setAviso(resultado.error.issues[0].message)
      return
    }
    const v = resultado.data
    setGuardando(true)
    try {
      let imagePath = imagenActual
      if (archivo) {
        const blob = await comprimirWebP(archivo)
        imagePath = await subirImagen(negocio.id, blob)
      }
      await guardarProducto(negocio.id, {
        id: editando === 'nuevo' ? undefined : (editando ?? undefined),
        name: v.name,
        description: v.description || null,
        price_usd: v.price_usd,
        category_id: v.category_id || null,
        unit: v.unit,
        stock: v.stock === '' ? null : Number(v.stock),
        is_active: v.is_active,
        sort: v.sort,
        image_path: imagePath
      })
      setEditando(null)
      await recargar()
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'Error inesperado al guardar')
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(p: ProductoAdmin) {
    if (!window.confirm(`¿Eliminar "${p.name}"? Esta acción no se puede deshacer.`)) return
    setAviso(null)
    try {
      await eliminarProducto(p.id)
      if (p.image_path) {
        try {
          await borrarImagen(p.image_path)
        } catch {
          setAviso('Producto eliminado, pero su imagen no pudo borrarse del storage')
        }
      }
      await recargar()
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'Error inesperado al eliminar')
    }
  }

  if (error) return <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>
  if (!productos) return <p role="status" className="mt-4 text-sm text-slate-600">Cargando productos…</p>

  return (
    <section aria-label="Productos" className="mt-4">
      <button type="button" onClick={abrirNuevo} className="rounded bg-marca px-3 py-1.5 text-sm font-medium text-white">
        Nuevo producto
      </button>
      {aviso && (
        <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-2 text-sm text-red-900">
          {aviso}
        </p>
      )}
      {editando && (
        <form onSubmit={guardar} noValidate className="mt-4 space-y-3 rounded border border-slate-200 p-4">
          <h3 className="font-semibold">{editando === 'nuevo' ? 'Nuevo producto' : 'Editar producto'}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-nombre" className="block text-sm font-medium">Nombre *</label>
              <input id="prod-nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="prod-precio" className="block text-sm font-medium">Precio USD *</label>
              <input id="prod-precio" type="number" step="0.01" min="0.01" value={form.price_usd} onChange={(e) => setForm({ ...form, price_usd: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="prod-categoria" className="block text-sm font-medium">Categoría</label>
              <select id="prod-categoria" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5">
                <option value="">Sin categoría</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prod-unidad" className="block text-sm font-medium">Unidad *</label>
              <input id="prod-unidad" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="prod-stock" className="block text-sm font-medium">Stock (vacío = sin control)</label>
              <input id="prod-stock" type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="prod-sort" className="block text-sm font-medium">Orden</label>
              <input id="prod-sort" type="number" min="0" value={form.sort} onChange={(e) => setForm({ ...form, sort: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
            </div>
          </div>
          <div>
            <label htmlFor="prod-descripcion" className="block text-sm font-medium">Descripción</label>
            <textarea id="prod-descripcion" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="prod-imagen" className="block text-sm font-medium">Imagen (se comprime a WebP &lt;200 KB antes de subir)</label>
            <input id="prod-imagen" type="file" accept="image/*" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} className="mt-1 block text-sm" />
            {imagenActual && !archivo && (
              <img src={urlImagen(imagenActual)} alt="Imagen actual del producto" className="mt-2 h-20 w-20 rounded object-cover" />
            )}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Activo (visible en el catálogo)
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={guardando} className="rounded bg-marca px-4 py-2 text-sm font-medium text-white disabled:bg-slate-300">
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" onClick={() => setEditando(null)} className="rounded border border-slate-300 px-4 py-2 text-sm">
              Cancelar
            </button>
          </div>
        </form>
      )}
      <ul className="mt-4 space-y-2">
        {productos.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3 text-sm">
            <div className="flex items-center gap-3">
              {p.image_path && (
                <img src={urlImagen(p.image_path)} alt={p.name} loading="lazy" className="h-12 w-12 rounded object-cover" />
              )}
              <div>
                <p className="font-medium">
                  {p.name} {!p.is_active && <span className="text-xs text-amber-700">(inactivo)</span>}
                </p>
                <p className="text-slate-600">
                  {usd(Number(p.price_usd))} / {p.unit}
                  {p.stock != null && ` · stock: ${p.stock}`}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => abrirEdicion(p)} className="rounded border border-slate-300 px-2 py-1">
                Editar
              </button>
              <button type="button" onClick={() => eliminar(p)} className="rounded border border-red-300 px-2 py-1 text-red-700">
                Eliminar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
