import axios, { type AxiosError } from 'axios'
import type { AuthResponse } from '@/services/authService'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

/**
 * The access token lives only in memory, where it can't be copied out of the browser's storage. What survives a
 * reload is the server's HttpOnly cookie, which page scripts can't read, so opening the app starts by renewing.
 */
let accessToken: string | null = null
export const getToken = () => accessToken
export const setToken = (token: string | null) => { accessToken = token }

let onRenewed: (session: AuthResponse) => void = () => {}
/** Told of every renewal, which also says who is signed in. */
export const onSessionRenewed = (listener: typeof onRenewed) => { onRenewed = listener }

/** The server said no to the session. A network or server error says nothing about it. */
export function isSessionRejected(error: unknown) {
  const status = (error as AxiosError)?.response?.status
  return status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429
}

let pending: Promise<string> | null = null

/** Gets a new access token. One at a time, across tabs too: the server replaces the cookie each time. */
export function renewSession(): Promise<string> {
  const ask = async () => {
    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, undefined, { withCredentials: true, timeout: 15000 })
    const session = response.data?.data as AuthResponse | undefined
    if (!session?.token) throw new Error('The server renewed the session without a token')
    accessToken = session.token
    onRenewed(session)
    return session.token
  }
  pending ??= (navigator.locks ? navigator.locks.request('ebee-session', ask) : ask())
    .finally(() => { pending = null })
  return pending
}

/** Forgets the session and goes to the sign-in page, which explains why. */
export function endSession(reason: string) {
  accessToken = null
  localStorage.removeItem('auth-storage')
  if (!window.location.pathname.startsWith('/login')) {
    window.location.href = `/login?reason=${reason}`
  }
}
