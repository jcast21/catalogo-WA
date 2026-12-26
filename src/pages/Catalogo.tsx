import { Link, useOutletContext } from 'react-router'
import { useCart } from '../features/carrito/context'
import { urlImagen, type NegocioEstado, type Producto } from '../features/catalogo/api'
import { bs, usd } from '../lib/formato'

export default function Catalogo() {
  const { catalogo, tasa } = useOutletContext<NegocioEstado>()
  const { agregar, aviso } = useCart()

  const grupos = catalogo.categorias
    .map((c) => ({ nombre: c.name, productos: catalogo.productos.filter((p) => p.category_id === c.id) }))
    .filter((g) => g.productos.length > 0)
  const idsConCategoria = new Set(catalogo.categorias.map((c) => c.id))
  const sueltos = catalogo.productos.filter((p) => p.category_id === null || !idsConCategoria.has(p.category_id))
  if (sueltos.length > 0) grupos.push({ nombre: 'Otros', productos: sueltos })

  return (
    <main className="mx-auto max-w-3xl p-6">
      {aviso && (
        <p role="alert" className="mb-3 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
          {aviso}
        </p>
      )}
      {catalogo.productos.length === 0 && (
        <p className="text-sm text-slate-600">Este negocio aún no tiene productos publicados.</p>
      )}
      {grupos.map((g) => (
        <section key={g.nombre} aria-labelledby={`cat-${g.nombre}`} className="mt-6 first:mt-0">
          <h2 id={`cat-${g.nombre}`} className="text-lg font-semibold text-slate-800">
            {g.nombre}
          </h2>
          <ul className="mt-2 space-y-2">
            {g.productos.map((p) => (
              <TarjetaProducto key={p.id} producto={p} tasaValue={tasa.value} onAgregar={() => agregar(p)} />
            ))}
          </ul>
        </section>
      ))}
      <Link to="carrito" className="mt-6 inline-block rounded bg-marca px-4 py-2 font-medium text-white">
        Ir al carrito
      </Link>
    </main>
  )
}

function TarjetaProducto({ producto, tasaValue, onAgregar }: { producto: Producto; tasaValue: number; onAgregar: () => void }) {
  const precio = Number(producto.price_usd)
  const agotado = producto.stock === 0
  return (
    <li className="flex items-start justify-between gap-3 rounded border border-slate-200 p-3">
      {producto.image_path && (
        <img
          src={urlImagen(producto.image_path)}
          alt={producto.name}
          loading="lazy"
          className="h-20 w-20 shrink-0 rounded object-cover"
        />
      )}
      <div>
        <h3 className="font-semibold">{producto.name}</h3>
        {producto.description && <p className="text-sm text-slate-600">{producto.description}</p>}
        <p className="mt-1 text-sm">
          <strong>{usd(precio)}</strong> · {bs(precio * tasaValue)}{' '}
          <span className="text-slate-500">/ {producto.unit}</span>
        </p>
        {producto.stock != null && (
          <p className="text-xs text-slate-500">{agotado ? 'Agotado' : `Disponibles: ${producto.stock}`}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onAgregar}
        disabled={agotado}
        className="shrink-0 rounded bg-marca px-3 py-1.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Agregar
      </button>
    </li>
  )
}
