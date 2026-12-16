import { useSyncExternalStore } from 'react'

const KEY = 'ebee.sidebar.pinned'
const listeners = new Set<() => void>()

function read() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Whether the sidebar panel stays open beside the page; kept in this browser. */
export function useSidebarPinned(): [boolean, (pinned: boolean) => void] {
  const pinned = useSyncExternalStore(subscribe, read, () => false)
  const setPinned = (next: boolean) => {
    try {
      localStorage.setItem(KEY, next ? '1' : '0')
    } catch {
      // Storage blocked: the choice lasts until the page reloads only if we keep it, so we don't.
    }
    listeners.forEach(listener => listener())
  }
  return [pinned, setPinned]
}
