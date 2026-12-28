import { useCallback, useEffect, useRef, useState } from 'react'

const NONE: ReadonlySet<string> = new Set()

/**
 * Rows that are finished with fade out while the list is fetched again. They come back after a
 * few seconds if they are still in the list, such as when the fetch failed.
 */
export function useLeavingRows() {
  const [leaving, setLeaving] = useState(NONE)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const leave = useCallback((ids: string[]) => {
    clearTimeout(timer.current)
    setLeaving(new Set(ids))
    timer.current = setTimeout(() => setLeaving(NONE), 3000)
  }, [])

  const leavingClass = (id: string) => leaving.has(id) ? 'animate-row-leave' : undefined
  return { leave, leavingClass }
}
