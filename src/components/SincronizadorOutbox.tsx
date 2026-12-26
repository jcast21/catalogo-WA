import { useEffect, useState } from 'react'
import type { Checkout } from '../features/carrito/schema'
import { crearPedido } from '../features/pedido/api'
import { procesarOutbox, type ResultadoSync } from '../lib/outbox'

// Al montar y al volver la red, envía los pedidos encolados offline.
// Éxito: vacía el carrito de ese slug. Error (p. ej. stock): conserva el carrito y avisa (D-01).
export function SincronizadorOutbox() {
  const [resultado, setResultado] = useState<ResultadoSync | null>(null)

  useEffect(() => {
    let activo = true
    const sincronizar = async () => {
      const r = await procesarOutbox((slug, payload) => crearPedido(slug, payload as Checkout))
      if (activo && (r.enviados > 0 || r.errores > 0)) setResultado(r)
    }
    void sincronizar()
    window.addEventListener('online', sincronizar)
    return () => {
      activo = false
      window.removeEventListener('online', sincronizar)
    }
  }, [])

  if (!resultado) return null
  const primerError = resultado.detalle.find((d) => d.estado === 'error')
  return (
    <div className="px-4 py-2 text-center text-sm">
      {resultado.enviados > 0 && (
        <p role="status" className="text-emerald-800">
          {resultado.enviados} pedido(s) guardado(s) enviado(s) correctamente.
        </p>
      )}
      {primerError && (
        <p role="alert" className="text-red-800">
          No se pudo enviar un pedido guardado: {primerError.error}. Tu carrito se conservó.
        </p>
      )}
    </div>
  )
}
