import { useEffect, useState } from 'react'

const NONE: ReadonlyMap<string, string> = new Map()
const NEW = 'animate-row-enter animate-highlight-new'
const CHANGED = 'animate-highlight-update'

// updatedAt moves without anything on screen changing.
const signature = (row: unknown) => JSON.stringify(row, (key, value) => key === 'updatedAt' ? undefined : value)

/**
 * Briefly highlights the rows of a live list that are new or changed since it was last fetched.
 *
 * @param rows  the fetched rows. Must be the same array until the next fetch, or undefined while there is none
 * @param scope what was asked for (filters, page). A different scope is a different list, so nothing glows
 * @param total how many rows there are on every page. Without growth, a row that turns up only moved in from the next page
 */
export function useRowGlow<T extends { id: string }>(rows: T[] | null | undefined, scope = '', total = rows?.length ?? 0) {
  const [seen, setSeen] = useState({ rows, scope, total, glow: NONE })

  if (rows !== seen.rows || scope !== seen.scope) {
    let glow = NONE
    if (rows && seen.rows && scope === seen.scope) {
      const before = new Map(seen.rows.map(row => [row.id, signature(row)]))
      const found = new Map<string, string>()
      for (const row of rows) {
        const old = before.get(row.id)
        if (old === undefined) { if (total > seen.total) found.set(row.id, NEW) }
        else if (old !== signature(row)) found.set(row.id, CHANGED)
      }
      if (found.size) glow = found
    }
    setSeen({ rows, scope, total, glow })
  }

  const { glow } = seen
  useEffect(() => {
    if (!glow.size) return
    // Taken off once it has played, so the same row can glow again.
    const timer = setTimeout(() => setSeen(now => now.glow === glow ? { ...now, glow: NONE } : now), 2000)
    return () => clearTimeout(timer)
  }, [glow])

  return (id: string) => glow.get(id)
}
