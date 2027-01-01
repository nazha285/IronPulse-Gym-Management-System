import { Navigate, Outlet } from 'react-router'
import { homeFor, useAuth, type Role } from '../AuthContext'

export default function RequireRole({ role }: { role: Role }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />
  return <Outlet />
}
