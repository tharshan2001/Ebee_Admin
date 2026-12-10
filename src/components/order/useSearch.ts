import { useEffect, useState } from 'react'

/**
 * Debounced remote search. Results are only returned for the query they answer, so a list
 * can't offer (or Enter can't pick) matches for text that has since changed.
 * `run` must be stable (declare it outside the component).
 */
export function useSearch<T>(query: string, run: (q: string) => Promise<T[]>) {
  const q = query.trim()
  const [answer, setAnswer] = useState<{ q: string; results: T[]; failed: boolean }>({ q: '', results: [], failed: false })

  useEffect(() => {
    if (!q) return
    let cancelled = false
    const timer = setTimeout(() => {
      run(q)
        .then(results => { if (!cancelled) setAnswer({ q, results, failed: false }) })
        .catch(() => { if (!cancelled) setAnswer({ q, results: [], failed: true }) })
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [q, run])

  const current = !!q && answer.q === q
  return {
    results: current ? answer.results : [],
    loading: !!q && !current,
    failed: current && answer.failed,
  }
}
