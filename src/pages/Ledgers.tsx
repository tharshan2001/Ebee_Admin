import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, RefreshCw } from 'lucide-react'
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { SearchBox } from '@/components/finance/SearchBox'
import { StatStrip } from '@/components/finance/StatStrip'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonTable } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'
import { cn } from '@/lib/utils'
import { accountingService, type LedgerBook } from '@/services/accountingService'

const money = (n: number) => `LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const date = (s: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s))
const TYPE_LABEL: Record<string, string> = {
  INVOICE: 'Invoice', PAYMENT: 'Payment', CREDIT_NOTE: 'Credit note', REFUND: 'Refund', BOUNCED_CHEQUE: 'Bounced cheque', ADVANCE_TRANSFER: 'Advance used',
  ADJUSTMENT: 'Adjustment', ADVANCE: 'Advance (old)', EXPENSE: 'Return', DEBIT: 'Return', COMMISSION: 'Commission', PAYOUT: 'Payout',
}
const BOOKS: { key: LedgerBook; label: string; party: string }[] = [
  { key: 'customer', label: 'Customers', party: 'Customer' },
  { key: 'supplier', label: 'Suppliers', party: 'Supplier' },
  { key: 'agent', label: 'Agents', party: 'Agent' },
]

/**
 * The customer, supplier and agent ledgers: every entry with its party's running balance, newest
 * first, a page at a time. These are separate party ledgers, not a double-entry book.
 */
export default function Ledgers() {
  const [params, setParams] = useSearchParams()
  const book: LedgerBook = BOOKS.find(b => b.key === params.get('book'))?.key ?? 'customer'
  const party = BOOKS.find(b => b.key === book)!.party
  const [search, setSearch] = useState('')
  const query = useDebounced(search.trim())
  const { ref, result, loading, reload, pager } = useServerPage(
    (page, size) => accountingService.getLedger({ book, search: query, page, size }),
    `${book}|${query}`, "Couldn't load the ledgers")
  const rows = result?.page.content ?? []

  const c = result?.customerBalance ?? 0
  const s = result?.supplierBalance ?? 0
  const a = result?.agentBalance ?? 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div data-testid="ledger-summary">
        <StatStrip stats={[
          { label: c >= 0 ? 'Customers owe us' : 'We owe customers', value: money(c) },
          { label: s >= 0 ? 'We owe suppliers' : 'Prepaid to suppliers', value: money(s) },
          { label: a >= 0 ? 'We owe agents' : 'Agents owe us', value: money(a) },
        ]} />
      </div>

      <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          <div role="tablist" aria-label="Choose ledger" className="inline-flex gap-1 rounded-lg bg-muted p-1">
            {BOOKS.map(b => (
              <button key={b.key} type="button" role="tab" aria-selected={book === b.key}
                onClick={() => { setSearch(''); setParams(b.key === 'customer' ? {} : { book: b.key }, { replace: true }) }}
                className={cn('relative isolate h-7 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  book === b.key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {book === b.key && <GlideHighlight group="ledgers" />}
                {b.label}
              </button>
            ))}
          </div>
          <SearchBox value={search} onChange={setSearch} placeholder={`Search ${party.toLowerCase()} or description`} />
          <Button size="sm" variant="outline" className="ml-auto h-8 gap-1.5" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>

        <div ref={ref} className="min-h-0 flex-1 overflow-auto">
          {loading ? (
            <div className="p-4"><SkeletonTable rows={5} /></div>
          ) : rows.length === 0 ? (
            <EmptyState icon={BookOpen} title={query ? 'No entries match your search' : 'No entries yet'} />
          ) : (
            <DataTable
            rows={rows}
            getRowKey={(e) => e.id}
            rowProps={() => ({ 'data-testid': "ledger-row" })}
            columns={[
              { id: 'date', header: 'Date', className: 'whitespace-nowrap text-xs text-muted-foreground',
                cell: (e) => (
                  <>
                    {date(e.createdAt)}
                  </>
                ) },
              { id: 'party', header: (<>{party}</>),
                cell: (e) => (
                  <>
                    <p className="max-w-56 truncate text-sm font-medium">{e.name || '—'}</p>
                    {e.code && <p className="text-xs text-muted-foreground">{e.code}</p>}
                  </>
                ) },
              { id: 'entry', header: 'Entry',
                cell: (e) => (
                  <>
                    <Badge variant="outline" className="font-normal">{TYPE_LABEL[e.transactionType ?? ''] ?? e.transactionType ?? '—'}</Badge>
                    {e.description && <p className="mt-0.5 max-w-72 truncate text-xs text-muted-foreground" title={e.description}>{e.description}</p>}
                  </>
                ) },
              { id: 'debit', header: 'Debit', align: 'right', className: 'whitespace-nowrap text-sm tabular-nums',
                cell: (e) => (
                  <>
                    {e.debit ? money(e.debit) : '—'}
                  </>
                ) },
              { id: 'credit', header: 'Credit', align: 'right', className: 'whitespace-nowrap text-sm tabular-nums',
                cell: (e) => (
                  <>
                    {e.credit ? money(e.credit) : '—'}
                  </>
                ) },
              { id: 'balance', header: 'Balance', align: 'right', className: 'whitespace-nowrap text-sm font-semibold tabular-nums',
                cell: (e) => (
                  <>
                    {money(e.balance)}{e.balance < 0 && <span className="text-xs font-normal text-muted-foreground"> cr</span>}
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </section>
    </div>
  )
}
