import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { describe, type ReviewRow, type RowState } from './importReport'

const PAGE_SIZE = 50
const BADGE = { problem: ['destructive', 'Problem'], note: ['warning', 'Check'], ready: ['success', 'Ready'] } as const

interface Props { columns: string[]; rows: ReviewRow[] }

/** Every row of the file, filterable by state, with the cells at fault highlighted. */
export function ImportRowsTable({ columns, rows }: Props) {
  const [filter, setFilter] = useState<RowState | 'all'>(rows.some(r => r.state === 'problem') ? 'problem' : 'all')
  const [page, setPage] = useState(0)

  const count = (s: RowState) => rows.filter(r => r.state === s).length
  const tabs = [
    ['all', 'All rows', rows.length], ['problem', 'Problems', count('problem')],
    ['note', 'To check', count('note')], ['ready', 'Ready', count('ready')],
  ] as const
  const matching = filter === 'all' ? rows : rows.filter(r => r.state === filter)
  const pages = Math.max(Math.ceil(matching.length / PAGE_SIZE), 1)
  const current = Math.min(page, pages - 1)

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex gap-1 border-b border-border px-3 py-2" role="tablist">
        {tabs.map(([key, label, n]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key} disabled={n === 0}
            onClick={() => { setFilter(key); setPage(0) }}
            className={cn('rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50',
              filter === key ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted')}>
            {label} <span className="tabular-nums">{n}</span>
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14">Row</TableHead><TableHead className="w-24">Status</TableHead>
              <TableHead className="min-w-72">What to fix or check</TableHead>
              {columns.map(c => <TableHead key={c} className="whitespace-nowrap font-mono text-xs">{c}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {matching.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE).map(r => (
              <TableRow key={r.row} data-testid="import-row">
                <TableCell className="tabular-nums">{r.row}</TableCell>
                <TableCell><Badge variant={BADGE[r.state][0]}>{BADGE[r.state][1]}</Badge></TableCell>
                <TableCell className="text-xs">
                  {r.problems.map((e, i) => <p key={`p${i}`} className="text-destructive">{describe(e)}</p>)}
                  {r.notes.map((e, i) => <p key={`n${i}`} className="text-muted-foreground">{describe(e)}</p>)}
                </TableCell>
                {columns.map(c => (
                  <TableCell key={c} className={cn('max-w-56 truncate whitespace-nowrap text-xs',
                    r.problems.some(e => e.column === c) && 'bg-destructive/10 text-destructive')}>
                    {r.values[c] || '—'}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <span>Page {current + 1} of {pages}</span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>Prev</Button>
            <Button variant="outline" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  )
}
