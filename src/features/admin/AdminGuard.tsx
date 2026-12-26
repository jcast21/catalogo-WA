import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useParams } from 'react-router'
import { AvisoError, Cargando } from '../../components/Estados'
import { useAuth } from '../auth/context'
import { obtenerNegocioAdmin, verificarMembresia } from './api'

export function AdminGuard({ children }: { children: ReactNode }) {
  const { slug } = useParams()
  const { session, cargando } = useAuth()
  const location = useLocation()
  const [acceso, setAcceso] = useState<'pendiente' | 'ok' | 'negado' | 'error'>('pendiente')
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    if (!session || !slug) return
    let activo = true
    ;(async () => {
      try {
        const negocio = await obtenerNegocioAdmin(slug)
        const ok = await verificarMembresia(negocio.id, session.user.id)
        if (activo) setAcceso(ok ? 'ok' : 'negado')
      } catch (e) {
        if (activo) {
          setAcceso('error')
          setMensaje(e instanceof Error ? e.message : 'Error inesperado al verificar el acceso')
        }
      }
    })()
    return () => {
      activo = false
    }
  }, [session, slug])

  if (cargando) return <Cargando />
  if (!session) return <Navigate to="/login" replace state={{ desde: location.pathname }} />
  if (acceso === 'pendiente') return <Cargando texto="Verificando acceso…" />
  if (acceso === 'negado') return <AvisoError mensaje="No tienes acceso a este negocio" />
  if (acceso === 'error') return <AvisoError mensaje={mensaje} />
  return <>{children}</>
}
