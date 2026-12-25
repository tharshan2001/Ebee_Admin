import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { endSession, getToken, isSessionRejected, renewSession } from '@/lib/session'

/** Shows the app once there is a session. After a reload that means renewing it first, before any page loads data. */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const [ready, setReady] = useState(() => !!getToken())
  const [unreachable, setUnreachable] = useState(false)

  const renew = useCallback(() => {
    setUnreachable(false)
    renewSession().then(() => setReady(true)).catch(error => {
      if (isSessionRejected(error)) endSession('session_expired')
      else setUnreachable(true)
    })
  }, [])

  useEffect(() => {
    if (isAuthenticated && !getToken()) renew()
  }, [isAuthenticated, renew])

  if (!isAuthenticated) return <Navigate to="/login" />

  if (unreachable) {
    return (
      <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <p className="text-sm text-muted-foreground">Couldn’t reach the server. You are still signed in.</p>
        <Button variant="outline" onClick={renew}>Try again</Button>
      </div>
    )
  }

  if (isLoading || !ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
      </div>
    )
  }

  return <>{children}</>
}
