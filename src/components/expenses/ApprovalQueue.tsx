import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { expenseService, EXPENSE_CATEGORY_LABELS, type ExpenseResponse } from '@/services/expenseService'
import type { PaymentAccount } from '@/services/financeService'
import { useExpenseAccounts } from './useExpenseAccounts'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s))
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** Account picker for where an approved expense is paid from. */
export function PayFromSelect({ accounts, value, onChange, defaultId }: { accounts: PaymentAccount[]; value: string; onChange: (v: string) => void; defaultId: string }) {
  return (
    <select aria-label="Pay from" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={value} onChange={e => onChange(e.target.value)}>
      {!defaultId && <option value="">Default account (none set)</option>}
      {accounts.map(a => (
        <option key={a.id} value={a.id}>{a.name} · {money(a.balance)}{a.id === defaultId ? ' (default)' : ''}</option>
      ))}
    </select>
  )
}

/** Pending expenses, oldest first, approved from one chosen account or rejected with a reason. */
export function ApprovalQueue({ onChanged, onOpen }: { onChanged: () => void; onOpen: (id: string) => void }) {
  const [rows, setRows] = useState<ExpenseResponse[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const { accounts, defaultId } = useExpenseAccounts()
  const [chosen, setChosen] = useState<string | null>(null)
  const accountId = chosen ?? defaultId
  const [confirm, setConfirm] = useState<ExpenseResponse[] | null>(null)
  const [rejecting, setRejecting] = useState<ExpenseResponse | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const fetchPending = () => expenseService.getAllExpenses(0, 200, 'PENDING')
    // Filter here too: a backend without the status filter returns every expense.
    .then(p => p.content.filter(e => e.status === 'PENDING').sort((a, b) => a.dateIncurred.localeCompare(b.dateIncurred)))
  useEffect(() => {
    let cancelled = false
    fetchPending()
      .then(r => { if (!cancelled) setRows(r) })
      .catch(err => { if (!cancelled) { setRows([]); toast.error(errorMessage(err, "Couldn't load expenses to approve")) } })
    return () => { cancelled = true }
  }, [])
  const reload = async () => { setRows(await fetchPending().catch(() => [])); setSelected([]); onChanged() }

  const account = accounts.find(a => a.id === accountId)
  const picked = (rows ?? []).filter(e => selected.includes(e.id))
  const total = (list: ExpenseResponse[]) => list.reduce((s, e) => s + e.amount, 0)
  const allPicked = !!rows?.length && rows.every(e => selected.includes(e.id))

  const approve = async (list: ExpenseResponse[]) => {
    setBusy(true)
    let ok = 0
    for (const e of list) {
      try { await expenseService.approveExpense(e.id, accountId || undefined); ok++ }
      catch (err) { toast.error(`${e.description}: ${errorMessage(err, "couldn't approve")}`) }
    }
    if (ok) toast.success(`Approved ${ok} expense${ok === 1 ? '' : 's'}${account ? `, paid from ${account.name}` : ''}`)
    setBusy(false); setConfirm(null); await reload()
  }
  const reject = async () => {
    if (!rejecting) return
    setBusy(true)
    try { await expenseService.rejectExpense(rejecting.id, reason.trim()); toast.success('Expense rejected'); setRejecting(null); setReason(''); await reload() }
    catch (err) { toast.error(errorMessage(err, "Couldn't reject it")) }
    finally { setBusy(false) }
  }

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden" data-testid="approval-queue">
      <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            To approve <span className="text-xs font-normal text-muted-foreground">· {rows?.length ?? '…'}{rows?.length ? ` · ${money(total(rows))}` : ''}</span>
          </h3>
          <p className="text-xs text-muted-foreground">Approving records the money as paid out of the account you choose.</p>
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Pay from</Label>
          <PayFromSelect accounts={accounts} value={accountId} onChange={setChosen} defaultId={defaultId} />
          <Button size="sm" className="h-8" disabled={picked.length === 0 || busy} onClick={() => setConfirm(picked)} data-testid="approve-selected">
            Approve {picked.length || ''} selected{picked.length ? ` · ${money(total(picked))}` : ''}
          </Button>
        </div>
      </div>
      {!rows ? <div className="p-4 space-y-2">{[0, 1].map(i => <Skeleton key={i} className="h-8" />)}</div> : rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground text-center">Nothing waiting for approval.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"><input type="checkbox" aria-label="Select all" checked={allPicked} onChange={() => setSelected(allPicked ? [] : rows.map(e => e.id))} /></TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Submitted by</TableHead>
              <TableHead>What</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-[1%]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(e => (
              <TableRow key={e.id} data-testid="queue-row">
                <TableCell><input type="checkbox" aria-label={`Select ${e.description}`} checked={selected.includes(e.id)} onChange={() => setSelected(s => s.includes(e.id) ? s.filter(x => x !== e.id) : [...s, e.id])} /></TableCell>
                <TableCell className="text-sm whitespace-nowrap">{day(e.dateIncurred)}</TableCell>
                <TableCell className="text-sm whitespace-nowrap">{e.driverName || e.createdByName}</TableCell>
                <TableCell className="text-sm">
                  <button type="button" className="text-left hover:underline underline-offset-2" onClick={() => onOpen(e.id)}>
                    <span className="font-medium">{EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}</span>
                    <span className="block text-xs text-muted-foreground max-w-[320px] truncate">{e.description}</span>
                  </button>
                </TableCell>
                <TableCell className="text-right tabular-nums text-sm font-medium whitespace-nowrap">{money(e.amount)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {e.receiptUrl
                    ? <a href={e.receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 h-7 px-2 text-xs text-muted-foreground hover:text-foreground"><FileText className="h-3.5 w-3.5" /> Receipt</a>
                    : <span className="inline-block h-7 px-2 text-xs leading-7 text-muted-foreground">No receipt</span>}
                  <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={() => setConfirm([e])}>Approve</Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:text-destructive" onClick={() => setRejecting(e)}>Reject</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!confirm} onOpenChange={o => { if (!o) setConfirm(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Approve {confirm?.length === 1 ? 'this expense' : `${confirm?.length} expenses`}?</DialogTitle>
            <DialogDescription>
              {money(total(confirm ?? []))} recorded as paid out of {account ? `${account.name} (balance ${money(account.balance)})` : 'the default expense account'}.
              {account && account.balance < total(confirm ?? []) && ' That is more than the account holds.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => confirm && approve(confirm)}>Approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={o => { if (!o) { setRejecting(null); setReason('') } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject this expense?</DialogTitle>
            <DialogDescription>{rejecting && `${money(rejecting.amount)} from ${rejecting.driverName || rejecting.createdByName}: ${rejecting.description}`}</DialogDescription>
          </DialogHeader>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Reason</Label>
            <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. No receipt attached" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejecting(null); setReason('') }}>Cancel</Button>
            <Button variant="destructive" disabled={busy || !reason.trim()} onClick={reject}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
