import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Asks before leaving; call `proceed` to go ahead. */
type Guard = (proceed: () => void) => void

let guard: Guard | null = null

/**
 * While `active`, a refresh or closing the tab warns, and navigation made with
 * useGuardedNavigate (the sidebar) asks `ask` first. The browser's Back button is not covered:
 * BrowserRouter can't block it.
 */
export function useLeaveGuard(active: boolean, ask: Guard) {
  const latest = useRef(ask)
  useEffect(() => { latest.current = ask })

  useEffect(() => {
    if (!active) return
    const mine: Guard = proceed => latest.current(proceed)
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    guard = mine
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (guard === mine) guard = null
    }
  }, [active])
}

/** navigate() that lets a page with unsaved work ask first. */
export function useGuardedNavigate() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return useCallback((to: string) => {
    if (guard && to !== pathname) guard(() => navigate(to))
    else navigate(to)
  }, [navigate, pathname])
}
