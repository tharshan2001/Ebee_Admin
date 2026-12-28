import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { useFitRows } from './useFitRows'

interface Paged { page: { content: unknown[]; totalElements: number; totalPages: number } }

/**
 * One server page at a time, sized to the rows that fit on screen.
 *
 * @param load     fetches a page; must be stable for a given `filterKey`
 * @param filterKey changes when the search or filters change, which goes back to the first page
 */
export function useServerPage<R extends Paged>(load: (page: number, size: number) => Promise<R>, filterKey: string, errorText: string) {
  const { ref, rows: size } = useFitRows()
  const [position, setPosition] = useState({ key: filterKey, page: 0 })
  const page = position.key === filterKey ? position.page : 0
  const [reloads, setReloads] = useState(0)
  const request = `${filterKey}|${page}|${size}|${reloads}`
  const [failedRequest, setFailedRequest] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ result: R; key: string; scope: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    load(page, size)
      .then(result => {
        if (cancelled) return
        setLoaded({ result, key: filterKey, scope: `${filterKey}|${page}|${size}` })
        // The last row of the last page may have gone (paid, approved): step back.
        if (result.page.totalPages > 0 && page >= result.page.totalPages) setPosition({ key: filterKey, page: result.page.totalPages - 1 })
      })
      .catch(err => {
        if (cancelled) return
        setFailedRequest(request)
        toast.error(err.response?.data?.message || errorText)
      })
    return () => { cancelled = true }
    // `load` is recreated on every render; filterKey says when what it fetches has changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, size, filterKey, reloads, errorText])

  const reload = useCallback(() => setReloads(n => n + 1), [])
  // Rows of an earlier search are not the answer to this one.
  const result = failedRequest === request && loaded?.key !== filterKey ? null : loaded?.result ?? null
  const failed = failedRequest === request
  const total = result?.page.totalElements ?? 0
  const pages = Math.max(result?.page.totalPages ?? 1, 1)

  return {
    ref,
    result,
    /** The filters and page `result` answers, which trail behind the ones on screen while a fetch runs. */
    scope: loaded?.scope,
    failed,
    loading: !failed && (!loaded || loaded.key !== filterKey),
    reload,
    pager: {
      page, pages, total,
      from: total ? page * size + 1 : 0,
      to: Math.min((page + 1) * size, total),
      setPage: (next: number) => setPosition({ key: filterKey, page: next }),
    },
  }
}
