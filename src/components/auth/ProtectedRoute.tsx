import { Navigate, Outlet } from 'react-router'
import { api } from '../../services/api'

export default function ProtectedRoute() {
  const token = api.getToken()

  if (!token) {
    return <Navigate to="/sign-in" replace />
  }

  return <Outlet />
}
