import { GlideHighlight } from '@/components/ui/glide-highlight'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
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
            className={cn('relative isolate rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50',
              filter === key ? 'text-foreground' : 'text-muted-foreground hover:bg-muted')}>
            {filter === key && <GlideHighlight group="import-rows" className="bg-muted shadow-none" />}
            {label} <span className="tabular-nums">{n}</span>
          </button>
        ))}
      </div>
      <DataTable
        frame={false}
        rows={matching.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)}
        getRowKey={(r) => r.row}
        rowProps={() => ({ 'data-testid': 'import-row' })}
        columns={[
          { id: 'row', header: 'Row', width: 'w-14', className: 'tabular-nums', cell: (r) => r.row },
          { id: 'status', header: 'Status', width: 'w-24', cell: (r) => <Badge variant={BADGE[r.state][0]}>{BADGE[r.state][1]}</Badge> },
          {
            id: 'fix', header: 'What to fix or check', width: 'min-w-72', className: 'text-xs',
            cell: (r) => (
              <>
                {r.problems.map((e, i) => <p key={`p${i}`} className="text-destructive">{describe(e)}</p>)}
                {r.notes.map((e, i) => <p key={`n${i}`} className="text-muted-foreground">{describe(e)}</p>)}
              </>
            ),
          },
          ...columns.map(c => ({
            id: `col-${c}`,
            header: c,
            headClassName: 'font-mono normal-case',
            className: (r: (typeof matching)[number]) => cn('max-w-56 truncate whitespace-nowrap text-xs', r.problems.some(e => e.column === c) && 'bg-destructive/10 text-destructive'),
            cell: (r: (typeof matching)[number]) => r.values[c] || '—',
          })),
        ]}
      />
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
