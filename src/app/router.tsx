import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import NotFound from '../pages/NotFound'

const Landing = lazy(() => import('../pages/Landing'))
const Login = lazy(() => import('../pages/Login'))
const Admin = lazy(() => import('../pages/Admin'))
const AdminGuard = lazy(() => import('../features/admin/AdminGuard').then((m) => ({ default: m.AdminGuard })))
const NegocioLayout = lazy(() => import('../features/catalogo/NegocioLayout'))
const Catalogo = lazy(() => import('../pages/Catalogo'))
const Carrito = lazy(() => import('../pages/Carrito'))
const Pedido = lazy(() => import('../pages/Pedido'))

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/b/:slug" element={<NegocioLayout />}>
        <Route index element={<Catalogo />} />
        <Route path="carrito" element={<Carrito />} />
        <Route path="pedido/:code" element={<Pedido />} />
      </Route>
      <Route
        path="/b/:slug/admin"
        element={
          <AdminGuard>
            <Admin />
          </AdminGuard>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
