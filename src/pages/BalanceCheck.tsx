import { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { cn } from '@/lib/utils'
import { stockControlService, type ReconciliationRow } from '@/services/stockControlService'

const money = (n: number) => `${n < 0 ? '−' : ''}LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/**
 * Customer balance check: the ledger, the orders and the customer's stored balance should agree.
 * Run after each deploy; mismatches usually mean old data or a flow that posted wrongly.
 */
export default function BalanceCheck() {
  const [rows, setRows] = useState<ReconciliationRow[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [mismatchesOnly, setMismatchesOnly] = useState(true)

  useEffect(() => {
    let cancelled = false
    stockControlService.reconcileCustomers(true).then(r => { if (!cancelled) setRows(r) })
      .catch(err => { if (!cancelled) { setRows([]); setFailed(true); toast.error(errorMessage(err, "Couldn't run the balance check")) } })
    return () => { cancelled = true }
  }, [])

  const reload = async (only: boolean) => {
    setMismatchesOnly(only); setRows(null); setFailed(false)
    try { setRows(await stockControlService.reconcileCustomers(only)) }
    catch (err) { setRows([]); setFailed(true); toast.error(errorMessage(err, "Couldn't run the balance check")) }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted-foreground">For each customer: the ledger, what their orders still owe, and the balance stored on their account should be the same.</p>
      </div>
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
          <h3 className="type-card-title text-foreground flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-muted-foreground" /> Customers
            {rows && !failed && <span className="text-xs font-normal text-muted-foreground">· {rows.length} {mismatchesOnly ? 'not agreeing' : 'checked'}</span>}
          </h3>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={mismatchesOnly} onChange={e => reload(e.target.checked)} /> Only customers that don't agree
          </label>
        </div>
        <DataTable
            rows={(rows ?? [])}
            getRowKey={(r) => r.customerId}
            rowProps={() => ({ 'data-testid': 'recon-row' })}
            loading={!!(rows === null)}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground" data-testid={failed ? 'recon-failed' : 'recon-ok'}>{failed ? "The balance check didn't run." : mismatchesOnly ? 'All customer balances agree.' : 'No customers yet.'}</div>
            }
            columns={[
              { id: 'customer', header: 'Customer', className: 'text-sm',
                cell: (r) => (
                  <>
                    {r.customerName}
                    {r.legacyAdvanceEntries > 0 && <Badge variant="warning" className="ml-2 font-normal">{r.legacyAdvanceEntries} old advance entr{r.legacyAdvanceEntries === 1 ? 'y' : 'ies'}</Badge>}
                  </>
                ) },
              { id: 'ledger', header: 'Ledger', align: 'right', className: 'tabular-nums text-sm',
                cell: (r) => (
                  <>
                    {money(r.ledgerBalance)}
                  </>
                ) },
              { id: 'orders-still-owe', header: 'Orders still owe', align: 'right', className: 'tabular-nums text-sm',
                cell: (r) => (
                  <>
                    {money(r.ordersOutstanding)}
                  </>
                ) },
              { id: 'stored-on-account', header: 'Stored on account', align: 'right', className: (r) => cn('text-right tabular-nums text-sm', r.storedOutstanding !== r.ledgerBalance && 'text-destructive'),
                cell: (r) => (
                  <>
                    {money(r.storedOutstanding)}
                  </>
                ) },
              { id: 'difference', header: 'Difference', align: 'right', className: (r) => cn('text-right tabular-nums text-sm font-medium', r.difference !== 0 && 'text-destructive'),
                cell: (r) => (
                  <>
                    {money(r.difference)}
                  </>
                ) },
            ]}
          />
      </div>
      <p className="text-xs text-muted-foreground">
        To correct one customer, use Adjust on their row in Customer Balances: it posts a proper ledger entry.
      </p>
    </div>
  )
}
