import { useCallback, useEffect, useRef, useState } from 'react'
import type { Mark } from '@/components/ui/status-mark'

const SHOWN_MS = 1500

/**
 * The mark for a save that stays on the page: busy while it runs, then a tick or a cross for a moment.
 * `track` passes the result or the error straight through, so it wraps the request inside an existing try.
 */
export function useSaveMark() {
  const [mark, setMark] = useState<Mark | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const track = useCallback(async <T,>(work: Promise<T>): Promise<T> => {
    clearTimeout(timer.current)
    setMark('busy')
    const settle = (result: Mark) => {
      setMark(result)
      timer.current = setTimeout(() => setMark(null), SHOWN_MS)
    }
    try {
      const value = await work
      settle('done')
      return value
    } catch (error) {
      settle('failed')
      throw error
    }
  }, [])

  return { mark, track }
}
