import { getSupabase } from '../../lib/supabase'

export async function iniciarSesion(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password })
  if (error) throw new Error('No se pudo iniciar sesión: revisa correo y contraseña')
}

export async function cerrarSesion(): Promise<void> {
  const { error } = await getSupabase().auth.signOut()
  if (error) throw new Error('No se pudo cerrar la sesión')
}
