import { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
  const [mismatchesOnly, setMismatchesOnly] = useState(true)

  useEffect(() => {
    let cancelled = false
    stockControlService.reconcileCustomers(true).then(r => { if (!cancelled) setRows(r) })
      .catch(err => { if (!cancelled) { setRows([]); toast.error(errorMessage(err, "Couldn't run the balance check")) } })
    return () => { cancelled = true }
  }, [])

  const reload = async (only: boolean) => {
    setMismatchesOnly(only); setRows(null)
    try { setRows(await stockControlService.reconcileCustomers(only)) }
    catch (err) { setRows([]); toast.error(errorMessage(err, "Couldn't run the balance check")) }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted-foreground">For each customer: the ledger, what their orders still owe, and the balance stored on their account should be the same.</p>
      </div>
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-muted-foreground" /> Customers
            {rows && <span className="text-xs font-normal text-muted-foreground">· {rows.length} {mismatchesOnly ? 'not agreeing' : 'checked'}</span>}
          </h3>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={mismatchesOnly} onChange={e => reload(e.target.checked)} /> Only customers that don't agree
          </label>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead className="text-right">Ledger</TableHead>
              <TableHead className="text-right">Orders still owe</TableHead>
              <TableHead className="text-right">Stored on account</TableHead>
              <TableHead className="text-right">Difference</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(rows ?? []).map(r => (
              <TableRow key={r.customerId} data-testid="recon-row">
                <TableCell className="text-sm">
                  {r.customerName}
                  {r.legacyAdvanceEntries > 0 && <Badge variant="warning" className="ml-2 font-normal">{r.legacyAdvanceEntries} old advance entr{r.legacyAdvanceEntries === 1 ? 'y' : 'ies'}</Badge>}
                </TableCell>
                <TableCell className="text-right tabular-nums text-sm">{money(r.ledgerBalance)}</TableCell>
                <TableCell className="text-right tabular-nums text-sm">{money(r.ordersOutstanding)}</TableCell>
                <TableCell className={cn('text-right tabular-nums text-sm', r.storedOutstanding !== r.ledgerBalance && 'text-destructive')}>{money(r.storedOutstanding)}</TableCell>
                <TableCell className={cn('text-right tabular-nums text-sm font-medium', r.difference !== 0 && 'text-destructive')}>{money(r.difference)}</TableCell>
              </TableRow>
            ))}
            {rows?.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8" data-testid="recon-ok">
                {mismatchesOnly ? 'All customer balances agree.' : 'No customers yet.'}
              </TableCell></TableRow>
            )}
            {rows === null && <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">Checking…</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        To correct one customer, use Adjust on their row in Customer Dues: it posts a proper ledger entry.
      </p>
    </div>
  )
}
