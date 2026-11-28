import type { ImportResult, RowError } from '@/services/importService'

export type RowState = 'problem' | 'note' | 'ready'

export interface ReviewRow {
  row: number
  values: Record<string, string | null>
  state: RowState
  problems: RowError[]
  notes: RowError[]
}

const byRow = (list: RowError[]) => {
  const map = new Map<number, RowError[]>()
  list.forEach(e => map.set(e.row, [...(map.get(e.row) ?? []), e]))
  return map
}

/** The file's rows, each with what is wrong with it or what importing it will do. */
export function reviewRows(result: ImportResult): ReviewRow[] {
  const problems = byRow(result.errors)
  const notes = byRow(result.notices ?? [])
  return (result.rows ?? []).map(r => {
    const p = problems.get(r.row) ?? []
    const n = notes.get(r.row) ?? []
    return { ...r, problems: p, notes: n, state: p.length ? 'problem' : n.length ? 'note' : 'ready' }
  })
}

export const describe = (e: RowError) => (e.column ? `${e.column}: ${e.message}` : e.message)

const cell = (value: string) => {
  // A leading = or @ would run as a formula when the report is opened in a spreadsheet.
  const safe = /^[=@]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Saves the rows with problems as a CSV that can be fixed and uploaded again. */
export function downloadProblemRows(columns: string[], rows: ReviewRow[], fileName: string) {
  const lines = [[...columns, 'problem'], ...rows.filter(r => r.state === 'problem')
    .map(r => [...columns.map(c => r.values[c] ?? ''), r.problems.map(describe).join('; ')])]
  const blob = new Blob([lines.map(l => l.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/\.(csv|xlsx|txt)$/i, '')}-to-fix.csv`
  a.click()
  URL.revokeObjectURL(url)
}
