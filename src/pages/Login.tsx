import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EyeIcon, EyeOffIcon } from '@animateicons/react/lucide'
import type { AxiosError } from 'axios'
import LoginYard from '@/components/login/LoginYard'
import type { YardState } from '@/components/login/yard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/contexts/AuthContext'

/** Why someone was sent here. */
const REASONS: Record<string, { state: YardState; message: string }> = {
  session_expired: { state: 'expired', message: 'Your session expired. Sign in again.' },
  forbidden: { state: 'refused', message: 'Access denied.' },
  network_error: { state: 'unreachable', message: "Couldn't reach the server. Check your connection and try again." },
}

export default function Login() {
  const [reason] = useState(() => REASONS[new URLSearchParams(window.location.search).get('reason') ?? ''])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [yard, setYard] = useState<YardState>(reason?.state ?? 'waiting')
  const [message, setMessage] = useState(reason?.message ?? '')
  const [wrong, setWrong] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const busy = yard === 'checking' || yard === 'entering'

  // Reloading the page shouldn't say it again
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.has('reason')) return
    params.delete('reason')
    window.history.replaceState(window.history.state, '', params.size ? `?${params}` : window.location.pathname)
  }, [])

  const clear = () => {
    setMessage('')
    setWrong(false)
    setYard('waiting')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setMessage('')
    setWrong(false)
    setYard('checking')
    try {
      await login(email, password)
      // Fetched while the door opens, so the dashboard is there when we are inside
      void import('./Dashboard').catch(() => {})
      setYard('entering')
    } catch (error) {
      // Only the answer is read from this error: it also holds the typed password.
      const answer = (error as AxiosError<{ message?: string }>).response
      setWrong(answer?.status === 401)
      setMessage(answer ? answer.data?.message || "Couldn't sign you in. Try again." : REASONS.network_error.message)
      setYard(!answer || answer.status >= 500 ? 'unreachable' : 'refused')
    }
  }

  return (
    <div className="grid min-h-screen bg-background md:grid-cols-[1fr_minmax(400px,34%)]">
      <LoginYard state={yard} onInside={() => navigate('/')} className="hidden md:block" />

      <main className="flex items-center justify-center border-l border-border p-8">
        <form onSubmit={handleSubmit} onInput={() => { if (!busy) clear() }} className="w-full max-w-[340px]">
          <h1 className="mb-7 text-3xl font-semibold text-foreground">Sign in to Ebee</h1>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@ebee.com"
              readOnly={busy}
              aria-invalid={wrong || undefined}
              required
              className="h-11"
            />
          </div>

          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm font-medium">Password</Label>
              <Link to="/forgot-password" className="text-xs text-brand-green-deep hover:underline">Forgot password?</Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                readOnly={busy}
                aria-invalid={wrong || undefined}
                required
                className="h-11 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Show password"
                aria-pressed={showPassword}
                className="absolute right-1 top-1 grid size-9 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="mt-5 h-11 w-full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</Button>

          {/* Always as tall as one line, so a message doesn't move the form */}
          <div className="mt-4 min-h-5 text-sm">
            {message && (yard === 'expired'
              ? <p role="status">{message}</p>
              : <p role="alert" className="text-destructive">{message}</p>)}
          </div>
        </form>
      </main>
    </div>
  )
}
