import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export interface AuthState {
  session: Session | null
  cargando: boolean
}

export const AuthContext = createContext<AuthState>({ session: null, cargando: true })

export function useAuth(): AuthState {
  return useContext(AuthContext)
}
