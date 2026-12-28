import { useRowGlow } from '@/hooks/useRowGlow'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Receipt } from 'lucide-react'
import { SearchBox } from '@/components/finance/SearchBox'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonTable } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'
import { expenseService, EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, type ExpenseCategory, type ExpenseStatus } from '@/services/expenseService'
import { day, isUndone, money, statusVariant } from './expenseFormat'

const SELECT = 'h-8 rounded-md border border-border bg-background px-2 text-sm'

interface Props { mine: boolean; version: number; live: number; onOpen: (id: string) => void }

/** Every expense (or your own), searched, filtered and paged by the server. */
export function ExpenseList({ mine, version, live, onOpen }: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<ExpenseCategory | ''>('')
  const [status, setStatus] = useState<ExpenseStatus | ''>('')
  const query = useDebounced(search.trim())
  const { ref, result, scope, loading, pager, reload } = useServerPage(
    async (page, size) => ({ page: await expenseService.search({ page, size, search: query || undefined, category: category || undefined, status: status || undefined }, mine) }),
    `${query}|${category}|${status}|${version}`, "Couldn't load expenses")
  useEffect(() => { if (live) reload() }, [live, reload])
  const rows = result?.page.content ?? []
  const glow = useRowGlow(result?.page.content, scope, result?.page.totalElements)
  const filtering = !!(query || category || status)

  return (
    <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search order, person or description" />
        <select aria-label="Category" className={SELECT} value={category} onChange={e => setCategory(e.target.value as ExpenseCategory | '')}>
          <option value="">All categories</option>
          {[...EXPENSE_CATEGORIES, 'DISCOUNT' as ExpenseCategory].map(c => <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>)}
        </select>
        <select aria-label="Status" className={SELECT} value={status} onChange={e => setStatus(e.target.value as ExpenseStatus | '')}>
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <div className="p-4"><SkeletonTable rows={5} /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} title={filtering ? 'No matching expenses' : 'No expenses yet'} description={filtering ? 'Try other filters' : undefined} />
        ) : (
          <DataTable
            rows={rows}
            getRowKey={(e) => e.id}
            rowClassName={(e) => glow(e.id)}
            onRowClick={(e) => onOpen(e.id)}
            columns={[
              { id: 'date', header: 'Date', className: 'whitespace-nowrap text-sm text-muted-foreground',
                cell: (e) => (
                  <>
                    {day(e.dateIncurred)}
                  </>
                ) },
              { id: 'expense', header: 'Expense',
                cell: (e) => e.orderId ? (
                  <>
                    <Link to={`/orders/${e.orderId}`} onClick={ev => ev.stopPropagation()} className="text-sm font-medium text-emerald-700 hover:underline">{e.orderNumber}</Link>
                    <button type="button" onClick={() => onOpen(e.id)} className="block max-w-md truncate text-left text-xs text-muted-foreground hover:underline">{[e.customerName, e.correctsId ? e.description.split(` on ${e.orderNumber}`).join('') : e.discountNote].filter(Boolean).join(' · ')}</button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => onOpen(e.id)} className="block max-w-md truncate text-left text-sm font-medium hover:underline">{e.description}</button>
                    <span className="text-xs text-muted-foreground">{e.driverName || e.createdByName}</span>
                  </>
                ) },
              { id: 'category', header: 'Category',
                cell: (e) => (
                  <>
                    <Badge variant="outline" className="font-normal">{EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}</Badge>
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'whitespace-nowrap text-sm font-semibold tabular-nums',
                cell: (e) => (
                  <>
                    {money(e.amount)}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (e) => (
                  <>
                    {isUndone(e) ? <Badge variant="neutral">Undone</Badge> : <Badge variant={statusVariant(e.status)} className="capitalize">{e.status.toLowerCase()}</Badge>}
                  </>
                ) },
              { id: 'receipt', header: 'Receipt', width: 'w-[1%]',
                cell: (e) => (
                  <>
                    {e.receiptUrl
                    ? <a href={e.receiptUrl} target="_blank" rel="noopener noreferrer" aria-label="Open receipt" onClick={ev => ev.stopPropagation()} className="inline-flex text-muted-foreground hover:text-foreground"><FileText className="h-4 w-4" /></a>
                    : <span className="text-xs text-muted-foreground">—</span>}
                  </>
                ) },
            ]}
          />
        )}
      </div>
      <TablePager {...pager} />
    </section>
  )
}
