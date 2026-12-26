import { lazy, Suspense } from 'react'
import { BrowserRouter } from 'react-router'
import { Cargando } from '../components/Estados'
import { InstallPrompt } from '../components/InstallPrompt'
import { OfflineBanner } from '../components/OfflineBanner'
import { AuthProvider } from '../features/auth/AuthProvider'
import { AppRoutes } from './router'

// Lazy: Dexie y supabase-js no entran en el chunk inicial (presupuesto de bundle).
const SincronizadorOutbox = lazy(() =>
  import('../components/SincronizadorOutbox').then((m) => ({ default: m.SincronizadorOutbox }))
)

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineBanner />
        <Suspense fallback={null}>
          <SincronizadorOutbox />
        </Suspense>
        <Suspense fallback={<Cargando />}>
          <AppRoutes />
        </Suspense>
        <InstallPrompt />
      </AuthProvider>
    </BrowserRouter>
  )
}
