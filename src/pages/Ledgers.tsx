import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/toast'
import { BookOpen, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { accountingService, type TrialBalanceLedgerEntry, type TrialBalanceResponse } from '../services'

const money = (n: number) => `LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const date = (s: string | null) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'
const TYPE_LABEL: Record<string, string> = {
  INVOICE: 'Invoice', PAYMENT: 'Payment', CREDIT_NOTE: 'Credit note', REFUND: 'Refund', ADVANCE_TRANSFER: 'Advance used',
  ADJUSTMENT: 'Adjustment', ADVANCE: 'Advance (old)', EXPENSE: 'Return', COMMISSION: 'Commission', PAYOUT: 'Payout',
}

type Book = 'customer' | 'supplier' | 'agent'
const BOOKS: { key: Book; label: string; party: string }[] = [
  { key: 'customer', label: 'Customers', party: 'Customer' },
  { key: 'supplier', label: 'Suppliers', party: 'Supplier' },
  { key: 'agent', label: 'Agents', party: 'Agent' },
]

/**
 * The customer, supplier and agent ledgers: every entry with its running balance.
 * (Was "Trial Balance", but these are separate party ledgers, not a double-entry book, so their
 * debits and credits are not expected to match; the old totals suggested they should.)
 */
export default function Ledgers() {
  const [report, setReport] = useState<TrialBalanceResponse | null>(null)
  const [book, setBook] = useState<Book>('customer')
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    let cancelled = false
    accountingService.getTrialBalance()
      .then(r => { if (!cancelled) setReport(r) })
      .catch(() => { if (!cancelled) toast.error("Couldn't load the ledgers") })
    return () => { cancelled = true }
  }, [])

  const refresh = async () => {
    setRefreshing(true)
    try { setReport(await accountingService.getTrialBalance()) }
    catch { toast.error("Couldn't load the ledgers") }
    finally { setRefreshing(false) }
  }

  // The API's `balance` is each entry's own net amount, so the running balance per party is worked
  // out here (entries arrive oldest first). Customer: debit − credit. Supplier / agent: credit − debit.
  const entries: (TrialBalanceLedgerEntry & { running: number })[] = useMemo(() => {
    if (!report) return []
    const all = book === 'customer' ? report.customerLedgers : book === 'supplier' ? report.supplierLedgers : report.agentLedgers
    const sign = book === 'customer' ? 1 : -1
    const totals = new Map<string, number>()
    const withRunning = all.map(e => {
      const next = (totals.get(e.entityId) ?? 0) + sign * ((e.debit ?? 0) - (e.credit ?? 0))
      totals.set(e.entityId, next)
      return { ...e, running: next }
    })
    const q = query.trim().toLowerCase()
    return q ? withRunning.filter(e => `${e.entityCode ?? ''} ${e.description ?? ''}`.toLowerCase().includes(q)) : withRunning
  }, [report, book, query])

  const t = report?.totals
  // Plain-language balances. Customer: + = they owe us. Supplier: + = we owe them, − = we prepaid. Agent: + = we owe them.
  const summary = t ? [
    { label: t.totalCustomerBalance >= 0 ? 'Customers owe us' : 'We owe customers', value: t.totalCustomerBalance, book: 'customer' as Book },
    { label: t.totalSupplierBalance >= 0 ? 'We owe suppliers' : 'Prepaid to suppliers', value: t.totalSupplierBalance, book: 'supplier' as Book },
    { label: t.totalAgentBalance >= 0 ? 'We owe agents' : 'Agents owe us', value: t.totalAgentBalance, book: 'agent' as Book },
  ] : []
  const party = BOOKS.find(b => b.key === book)!.party

  return (
    <div className="h-full flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Every customer, supplier and agent entry, with each party's running balance.</p>
        <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={refresh} disabled={refreshing}>
          <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
        </Button>
      </div>

      {/* Balances, in words */}
      <div className="grid grid-cols-3 gap-3 bg-card border border-border rounded-xl p-4" data-testid="ledger-summary">
        {!t ? [0, 1, 2].map(i => <Skeleton key={i} className="h-12" />) : summary.map((s, i) => (
          <button key={s.book} type="button" onClick={() => setBook(s.book)}
            className={cn('flex flex-col text-left', i < 2 && 'border-r border-border pr-2', i > 0 && 'pl-2')}>
            <span className="text-xs text-muted-foreground uppercase tracking-wider">{s.label}</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{money(s.value)}</span>
          </button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col min-h-0 flex-1">
        <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <BookOpen size={14} className="text-muted-foreground" /> {BOOKS.find(b => b.key === book)!.label} ledger
            <span className="text-xs font-normal text-muted-foreground">· {entries.length} entries</span>
          </h3>
          <div className="flex items-center gap-2">
            <div role="group" aria-label="Choose ledger" className="flex gap-1">
              {BOOKS.map(b => (
                <button key={b.key} type="button" aria-pressed={book === b.key} onClick={() => setBook(b.key)}
                  className={cn('h-8 px-3 rounded-lg border text-sm transition-colors',
                    book === b.key ? 'border-primary/40 bg-primary/8 text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                  {b.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${party.toLowerCase()} code or description`} className="h-8 w-64 pl-8 text-sm" />
            </div>
          </div>
        </div>
        <div className="overflow-y-auto min-h-0">
          {!report ? <div className="p-4 space-y-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-8" />)}</div> : (
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>{party} code</TableHead>
                  <TableHead>Entry</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e, i) => (
                  <TableRow key={`${e.entityId}-${i}`} data-testid="ledger-row">
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{date(e.createdAt)}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap font-medium">{e.entityCode ?? '—'}</TableCell>
                    <TableCell className="text-sm">
                      <span className="font-medium">{TYPE_LABEL[e.transactionType ?? ''] ?? e.transactionType ?? '—'}</span>
                      {e.description && <span className="block text-xs text-muted-foreground">{e.description}</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm whitespace-nowrap">{e.debit ? money(e.debit) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums text-sm whitespace-nowrap">{e.credit ? money(e.credit) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums text-sm font-medium whitespace-nowrap">{money(e.running)}{e.running < 0 && <span className="text-xs text-muted-foreground"> cr</span>}</TableCell>
                  </TableRow>
                ))}
                {entries.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">No entries{query ? ' match your search' : ''}.</TableCell></TableRow>}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  )
}
