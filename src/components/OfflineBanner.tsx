import { useOnline } from '../lib/conexion'

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="alert" className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      Sin conexión: navegas el catálogo guardado. Los pedidos que confirmes se enviarán al reconectar.
    </div>
  )
}
