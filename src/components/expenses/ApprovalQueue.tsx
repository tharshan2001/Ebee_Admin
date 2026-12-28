import { useRowGlow } from '@/hooks/useRowGlow'
import { useLeavingRows } from '@/hooks/useLeavingRows'
import { useEffect, useState } from 'react'
import { CheckCircle2, FileText } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SkeletonTable } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'
import { day, errorMessage, money } from './expenseFormat'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { expenseService, EXPENSE_CATEGORY_LABELS, type ExpenseResponse } from '@/services/expenseService'
import type { PaymentAccount } from '@/services/financeService'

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

/** Pending expenses, oldest first, a server page at a time; approve from one chosen account or reject with a reason. */
export function ApprovalQueue({ accounts, defaultId, version, live, onChanged, onOpen }: { accounts: PaymentAccount[]; defaultId: string; version: number; live: number; onChanged: () => void; onOpen: (id: string) => void }) {
  const { ref, result, scope, loading, pager, reload: refetch } = useServerPage(
    async (page, size) => ({ page: await expenseService.search({ page, size, status: 'PENDING', oldestFirst: true }, false) }),
    `${version}`, "Couldn't load expenses to approve")
  useEffect(() => { if (live) refetch() }, [live, refetch])
  const rows = result?.page.content ?? []
  const glow = useRowGlow(result?.page.content, scope, result?.page.totalElements)
  // Kept as whole expenses so a selection survives turning the page.
  const [selected, setSelected] = useState<Map<string, ExpenseResponse>>(new Map())
  const [chosen, setChosen] = useState<string | null>(null)
  const accountId = chosen ?? defaultId
  const [confirm, setConfirm] = useState<ExpenseResponse[] | null>(null)
  const [rejecting, setRejecting] = useState<ExpenseResponse | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const { leave, leavingClass } = useLeavingRows()

  const reload = () => { setSelected(new Map()); onChanged() }
  const toggle = (list: ExpenseResponse[], on: boolean) => setSelected(current => {
    const next = new Map(current)
    list.forEach(e => { if (on) next.set(e.id, e); else next.delete(e.id) })
    return next
  })

  const account = accounts.find(a => a.id === accountId)
  const picked = [...selected.values()]
  const total = (list: ExpenseResponse[]) => list.reduce((s, e) => s + e.amount, 0)
  const pageAllPicked = rows.length > 0 && rows.every(e => selected.has(e.id))

  const approve = async (list: ExpenseResponse[]) => {
    setBusy(true)
    const approved: string[] = []
    for (const e of list) {
      try { await expenseService.approveExpense(e.id, accountId || undefined); approved.push(e.id) }
      catch (err) { toast.error(`${e.description}: ${errorMessage(err, "couldn't approve")}`) }
    }
    if (approved.length) toast.success(`Approved ${approved.length} expense${approved.length === 1 ? '' : 's'}${account ? `, paid from ${account.name}` : ''}`)
    setBusy(false); setConfirm(null); leave(approved); reload()
  }
  const reject = async () => {
    if (!rejecting) return
    setBusy(true)
    try { await expenseService.rejectExpense(rejecting.id, reason.trim()); toast.success('Expense rejected'); leave([rejecting.id]); setRejecting(null); setReason(''); reload() }
    catch (err) { toast.error(errorMessage(err, "Couldn't reject it")) }
    finally { setBusy(false) }
  }

  return (
    <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card" data-testid="approval-queue">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <p className="text-xs text-muted-foreground">Oldest first. Approving records the money as paid out of the account you choose.</p>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Pay from</Label>
          <PayFromSelect accounts={accounts} value={accountId} onChange={setChosen} defaultId={defaultId} />
          <Button size="sm" className="h-8" disabled={picked.length === 0 || busy} onClick={() => setConfirm(picked)} data-testid="approve-selected">
            Approve {picked.length || ''} selected{picked.length ? ` · ${money(total(picked))}` : ''}
          </Button>
        </div>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-auto">
        {loading ? <div className="p-4"><SkeletonTable rows={5} /></div> : rows.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Nothing waiting for approval" />
        ) : (
          <DataTable
            rows={rows}
            getRowKey={(e) => e.id}
            rowClassName={(e) => leavingClass(e.id) ?? glow(e.id)}
            rowProps={() => ({ 'data-testid': "queue-row" })}
            columns={[
              { id: 'toggle-rows-pageallpicked', header: (<><input type="checkbox" aria-label="Select all on this page" checked={pageAllPicked} onChange={() => toggle(rows, !pageAllPicked)} /></>), width: 'w-10',
                cell: (e) => (
                  <>
                    <input type="checkbox" aria-label={`Select ${e.description}`} checked={selected.has(e.id)} onChange={() => toggle([e], !selected.has(e.id))} />
                  </>
                ) },
              { id: 'date', header: 'Date', className: 'whitespace-nowrap text-sm text-muted-foreground',
                cell: (e) => (
                  <>
                    {day(e.dateIncurred)}
                  </>
                ) },
              { id: 'expense', header: 'Expense',
                cell: (e) => (
                  <>
                    <button type="button" className="block max-w-md truncate text-left text-sm font-medium hover:underline" onClick={() => onOpen(e.id)}>{e.description}</button>
                    <span className="text-xs text-muted-foreground">{e.driverName || e.createdByName} · {EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}</span>
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'whitespace-nowrap text-sm font-semibold tabular-nums',
                cell: (e) => (
                  <>
                    {money(e.amount)}
                  </>
                ) },
              { id: 'receipt', header: 'Receipt',
                cell: (e) => (
                  <>
                    {e.receiptUrl
                    ? <a href={e.receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><FileText className="h-3.5 w-3.5" /> Receipt</a>
                    : <span className="text-xs text-muted-foreground">No receipt</span>}
                  </>
                ) },
              { id: 'actions', header: 'Actions', align: 'right', className: 'whitespace-nowrap',
                cell: (e) => (
                  <>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" className="h-7 px-3 text-xs" disabled={busy} onClick={() => setConfirm([e])}>Approve</Button>
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs text-destructive hover:text-destructive" onClick={() => setRejecting(e)}>Reject</Button>
                    </div>
                  </>
                ) },
            ]}
          />
        )}
      </div>
      <TablePager {...pager} />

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
            <Button mark={busy && 'busy'} onClick={() => confirm && approve(confirm)}>Approve</Button>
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
            <Input aria-label="Reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. No receipt attached" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejecting(null); setReason('') }}>Cancel</Button>
            <Button variant="destructive" disabled={!reason.trim()} mark={busy && 'busy'} onClick={reject}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
