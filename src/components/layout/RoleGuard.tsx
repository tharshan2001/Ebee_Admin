import { Navigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { homePath } from '@/lib/homePath'
import type { Role } from '../../types'

interface Props {
  children: React.ReactNode
  allowedRoles: Role[]
  fallback?: string
}

export default function RoleGuard({ children, allowedRoles, fallback }: Props) {
  const { user } = useAuth()

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to={fallback ?? homePath(user?.role)} replace />
  }

  return <>{children}</>
}
