import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { iniciarSesion } from '../features/auth/api'
import { useAuth } from '../features/auth/context'
import { loginSchema } from '../features/admin/schema'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, cargando } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const desde = (location.state as { desde?: string } | null)?.desde ?? '/'

  if (!cargando && session) return <Navigate to={desde} replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const resultado = loginSchema.safeParse({ email, password })
    if (!resultado.success) {
      setError(resultado.error.issues[0].message)
      return
    }
    setEnviando(true)
    try {
      await iniciarSesion(resultado.data.email, resultado.data.password)
      navigate(desde, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado al iniciar sesión')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-marca">Acceso del dueño</h1>
      <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium">
            Correo
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium">
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          />
        </div>
        {error && (
          <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="w-full rounded bg-marca px-4 py-2 font-medium text-white disabled:bg-slate-300"
        >
          {enviando ? 'Entrando…' : 'Iniciar sesión'}
        </button>
      </form>
      <Link to="/" className="mt-4 inline-block text-sm underline">
        Volver al inicio
      </Link>
    </main>
  )
}
