import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthContext } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<{ session: Session | null; cargando: boolean }>({
    session: null,
    cargando: true
  })

  useEffect(() => {
    let activo = true
    let unsubscribe: (() => void) | undefined
    ;(async () => {
      try {
        // Import dinámico: supabase-js no entra en el chunk inicial (presupuesto de bundle).
        const { getSupabase } = await import('../../lib/supabase')
        const supabase = getSupabase()
        const { data } = await supabase.auth.getSession()
        if (!activo) return
        setEstado({ session: data.session, cargando: false })
        const { data: sub } = supabase.auth.onAuthStateChange((_evento, session) => {
          if (activo) setEstado({ session, cargando: false })
        })
        unsubscribe = () => sub.subscription.unsubscribe()
      } catch {
        if (activo) setEstado({ session: null, cargando: false })
      }
    })()
    return () => {
      activo = false
      unsubscribe?.()
    }
  }, [])

  return <AuthContext.Provider value={estado}>{children}</AuthContext.Provider>
}
