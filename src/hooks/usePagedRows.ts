import { useState } from 'react'
import { useFitRows } from './useFitRows'

/** Splits a list into pages as tall as the space available, so the page never has to scroll. */
export function usePagedRows<T>(items: T[]) {
  const { ref, rows: size } = useFitRows()
  const [page, setPage] = useState(0)
  const pages = Math.max(Math.ceil(items.length / size), 1)
  const current = Math.min(page, pages - 1)
  const start = current * size
  return {
    ref,
    shown: items.slice(start, start + size),
    pager: { page: current, pages, from: items.length ? start + 1 : 0, to: Math.min(start + size, items.length), total: items.length, setPage },
  }
}
