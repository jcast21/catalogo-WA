import { Link } from 'react-router'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold text-marca">Página no encontrada</h1>
      <Link to="/" className="mt-4 inline-block text-marca underline">
        Volver al inicio
      </Link>
    </main>
  )
}
