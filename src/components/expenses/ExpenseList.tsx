import { useState } from 'react'
import { FileText, Receipt } from 'lucide-react'
import { SearchBox } from '@/components/finance/SearchBox'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonTable } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'
import { expenseService, EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, type ExpenseCategory, type ExpenseStatus } from '@/services/expenseService'
import { day, money, statusVariant } from './expenseFormat'

const SELECT = 'h-8 rounded-md border border-border bg-background px-2 text-sm'

interface Props { mine: boolean; version: number; onOpen: (id: string) => void }

/** Every expense (or your own), searched, filtered and paged by the server. */
export function ExpenseList({ mine, version, onOpen }: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<ExpenseCategory | ''>('')
  const [status, setStatus] = useState<ExpenseStatus | ''>('')
  const query = useDebounced(search.trim())
  const { ref, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await expenseService.search({ page, size, search: query || undefined, category: category || undefined, status: status || undefined }, mine) }),
    `${query}|${category}|${status}|${version}`, "Couldn't load expenses")
  const rows = result?.page.content ?? []
  const filtering = !!(query || category || status)

  return (
    <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search by description or person" />
        <select aria-label="Category" className={SELECT} value={category} onChange={e => setCategory(e.target.value as ExpenseCategory | '')}>
          <option value="">All categories</option>
          {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>)}
        </select>
        <select aria-label="Status" className={SELECT} value={status} onChange={e => setStatus(e.target.value as ExpenseStatus | '')}>
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <div className="p-4"><SkeletonTable rows={5} /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} title={filtering ? 'No matching expenses' : 'No expenses yet'} description={filtering ? 'Try other filters' : undefined} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead><TableHead>Expense</TableHead><TableHead>Category</TableHead>
                <TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead><TableHead className="w-[1%]">Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(e => (
                <TableRow key={e.id} className="cursor-pointer" onClick={() => onOpen(e.id)}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{day(e.dateIncurred)}</TableCell>
                  <TableCell>
                    <button type="button" className="block max-w-md truncate text-left text-sm font-medium hover:underline">{e.description}</button>
                    <span className="text-xs text-muted-foreground">{e.driverName || e.createdByName}</span>
                  </TableCell>
                  <TableCell><Badge variant="outline" className="font-normal">{EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}</Badge></TableCell>
                  <TableCell className="whitespace-nowrap text-right text-sm font-semibold tabular-nums">{money(e.amount)}</TableCell>
                  <TableCell><Badge variant={statusVariant(e.status)} className="capitalize">{e.status.toLowerCase()}</Badge></TableCell>
                  <TableCell>
                    {e.receiptUrl
                      ? <a href={e.receiptUrl} target="_blank" rel="noopener noreferrer" aria-label="Open receipt" onClick={ev => ev.stopPropagation()} className="inline-flex text-muted-foreground hover:text-foreground"><FileText className="h-4 w-4" /></a>
                      : <span className="text-xs text-muted-foreground">—</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <TablePager {...pager} />
    </section>
  )
}
