import { useRowGlow } from '@/hooks/useRowGlow'
import { moneyToAgents } from './moneyToAgents'
import { useLeavingRows } from '@/hooks/useLeavingRows'
import { useEffect, useState } from 'react'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'
import { Link } from 'react-router-dom'
import { Download, FileText } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { commissionService, type CommissionResponse } from '@/services/commissionService'
import { commissionConfigService } from '@/services/commissionConfigService'
import { payoutService } from '@/services/payoutService'
import type { Payout } from '@/types'
import { releaseDate, type Stage } from './stages'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s?: string | null) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** The order of each stage's list: what was counted or paid last, or what has waited longest. */
const SORT: Record<string, string> = { waiting: 'calculatedAt,desc', hold: 'approvedAt,asc', ready: 'approvedAt,asc', paid: 'paidAt,desc' }

/** One stage's commissions across every agent, with what can be done at that stage. */
export function CommissionStage({ stage, live, total, onChanged }: { stage: Stage; live: number; total?: number; onChanged: () => void }) {
  // The parent keys this component by stage, so a new stage mounts fresh.
  const { ref, result, scope, loading, reload, pager } = useServerPage(
    async (page, size) => ({ page: await commissionService.getStatusPage(stage.status, page, size, SORT[stage.key]) }),
    stage.status, "Couldn't load commissions")
  const rows = result?.page.content ?? []
  const glow = useRowGlow(result?.page.content, scope, result?.page.totalElements)
  const [holdDays, setHoldDays] = useState<number | null>(null)
  /** Ticked commissions, which can be on other pages. */
  const [picked, setPicked] = useState<CommissionResponse[]>([])
  const [confirm, setConfirm] = useState<'pay' | 'statement' | null>(null)
  const [rejecting, setRejecting] = useState<CommissionResponse | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const { leave, leavingClass } = useLeavingRows()

  useEffect(() => {
    if (stage.status !== 'APPROVED') return
    let cancelled = false
    commissionConfigService.getActiveConfigsByType('DEFAULT')
      .then(configs => { if (!cancelled) setHoldDays(configs[0]?.holdDays ?? 10) })
      .catch(() => { if (!cancelled) toast.error("Couldn't load the release dates") })
    return () => { cancelled = true }
  }, [stage.status])

  // Someone else's change: fetch again, keeping what is ticked and still at this stage.
  const [seen, setSeen] = useState(live)
  useEffect(() => {
    if (live === seen) return
    setSeen(live)
    reload()
    if (picked.length === 0) return
    commissionService.getCommissionsByStatus(stage.status).then(list => {
      const now = new Map(list.map(c => [c.id, c]))
      setPicked(was => was.flatMap(c => now.get(c.id) ?? []))
    }).catch(() => {})
  }, [live, seen, reload, picked.length, stage.status])

  const [now] = useState(() => Date.now())
  // Ready to pay and Paid (not yet on a statement) can be picked.
  const pickable = (c: CommissionResponse) => stage.status === 'PROCESSING' || (stage.status === 'PAID' && !c.payoutId)
  const selected = new Set(picked.map(c => c.id))
  const pickedTotal = stage.status === 'PROCESSING' ? moneyToAgents(picked) : picked.reduce((s, c) => s + c.commissionAmount, 0)
  const pickedAgents = [...new Set(picked.map(c => c.agentId))]

  /** @param done rows this takes off the list */
  const run = async (fn: () => Promise<unknown>, ok: string, fail: string, done: string[] = []) => {
    setBusy(true)
    try { await fn(); toast.success(ok); leave(done); setConfirm(null); setRejecting(null); setReason(''); setPicked([]); reload(); onChanged() }
    catch (err) { toast.error(errorMessage(err, fail)) }
    finally { setBusy(false) }
  }

  const toggle = (c: CommissionResponse) => setPicked(was => selected.has(c.id) ? was.filter(x => x.id !== c.id) : [...was, c])
  const pickableRows = rows.filter(pickable)
  const allPicked = pickableRows.length > 0 && pickableRows.every(c => selected.has(c.id))
  const togglePage = () => {
    const page = new Set(pickableRows.map(c => c.id))
    setPicked(was => allPicked ? was.filter(c => !page.has(c.id)) : [...was, ...pickableRows.filter(c => !selected.has(c.id))])
  }
  const pickEvery = async () => {
    setBusy(true)
    try { setPicked(await commissionService.getCommissionsByStatus(stage.status)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load commissions")) }
    finally { setBusy(false) }
  }

  return (
    <div className="flex h-full flex-col bg-card border border-border rounded-xl overflow-hidden" data-testid={`stage-${stage.key}`}>
      <div className="shrink-0 px-4 py-3 border-b border-border flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="type-card-title text-foreground">
            {stage.label} <span className="text-xs font-normal text-muted-foreground">· {loading ? '…' : pager.total}{total !== undefined && ` · ${money(total)}`}</span>
          </h3>
          <p className="text-xs text-muted-foreground">{stage.hint}</p>
        </div>
        {stage.status === 'PROCESSING' && allPicked && picked.length < pager.total && (
          <Button size="sm" variant="ghost" className="ml-auto h-8 shrink-0" disabled={busy} onClick={pickEvery}>Select all {pager.total}</Button>
        )}
        {stage.status === 'PROCESSING' && (
          <Button size="sm" className="h-8 shrink-0" disabled={picked.length === 0} onClick={() => setConfirm('pay')} data-testid="pay-selected">
            Pay {picked.length || ''} selected{picked.length ? ` · ${money(pickedTotal)}` : ''}
          </Button>
        )}
        {stage.status === 'PAID' && (
          <Button size="sm" variant="outline" className="h-8 shrink-0 gap-1.5" disabled={picked.length === 0} onClick={() => setConfirm('statement')}>
            <FileText className="h-3.5 w-3.5" /> Make payout statement{pickedAgents.length > 1 ? 's' : ''}
          </Button>
        )}
      </div>

      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto">
      {loading ? <div className="p-4 space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-8" />)}</div> : (
        <DataTable
            rows={rows.map((c) => {
          const release = releaseDate(c, holdDays)
          const daysLeft = release ? Math.ceil((release.getTime() - now) / 86_400_000) : null
          return { c, release, daysLeft }
        })}
            getRowKey={({ c }) => c.id}
            rowClassName={({ c }) => leavingClass(c.id) ?? glow(c.id)}
            rowProps={() => ({ 'data-testid': 'stage-row' })}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">Nothing at this stage.</div>
            }
            columns={[
              { id: 'setselected-allpicked-pickablerows-map-c-c-id', header: (<><input type="checkbox" aria-label="Select this page" checked={allPicked} onChange={togglePage} /></>), width: 'w-10', hidden: !(pickableRows.length > 0),
                cell: ({ c }) => (
                  <>
                    {pickable(c) && <input type="checkbox" aria-label={`Select ${c.orderNumber}`} checked={selected.has(c.id)} onChange={() => toggle(c)} />}
                  </>
                ) },
              { id: 'agent', header: 'Agent', className: 'whitespace-nowrap',
                cell: ({ c }) => (
                  <>
                    <Link to={`/commissions/${c.agentId}`} className="text-sm font-medium hover:underline underline-offset-2">{c.agentCode}</Link>
                    <span className="block text-xs text-muted-foreground">{c.agentName}</span>
                  </>
                ) },
              { id: 'order', header: 'Order', className: 'whitespace-nowrap',
                cell: ({ c }) => (
                  <>
                    <Link to={`/orders/${c.orderId}`} className="text-sm hover:underline underline-offset-2">{c.orderNumber}</Link>
                  </>
                ) },
              { id: 'order-amount', header: 'Order amount', align: 'right', className: 'tabular-nums text-sm whitespace-nowrap',
                cell: ({ c }) => (
                  <>
                    {money(c.orderAmount)}
                  </>
                ) },
              { id: 'commission', header: 'Commission', align: 'right', className: 'tabular-nums text-sm font-medium whitespace-nowrap',
                cell: ({ c }) => (
                  <>
                    {money(c.commissionAmount)} <span className="text-xs font-normal text-muted-foreground">{c.commissionRate}%</span>
                  </>
                ) },
              { id: 'stage-status-calculated-counted-stage-status-approved-ready-to-pay-on-stage-status-processing-delivered-paid', header: (<>{stage.status === 'CALCULATED' ? 'Counted' : stage.status === 'APPROVED' ? 'Ready to pay on' : stage.status === 'PROCESSING' ? 'Delivered' : 'Paid'}</>), className: 'text-sm whitespace-nowrap',
                cell: ({ c, release, daysLeft }) => (
                  <>
                    {stage.status === 'CALCULATED' && day(c.calculatedAt ?? c.createdAt)}
                    {stage.status === 'APPROVED' && (release ? <>{day(release.toISOString())} <span className="text-xs text-muted-foreground">{daysLeft! > 0 ? `in ${daysLeft} day${daysLeft === 1 ? '' : 's'}` : 'tonight'}</span></> : '—')}
                    {stage.status === 'PROCESSING' && day(c.approvedAt)}
                    {stage.status === 'PAID' && <>{day(c.paidAt)} {c.payoutId && <Badge variant="neutral" className="ml-1">On statement</Badge>}</>}
                  </>
                ) },
              { id: 'c6', header: '', align: 'right', width: 'w-[1%]', className: 'whitespace-nowrap',
                cell: ({ c, daysLeft }) => (
                  <>
                    {stage.status === 'APPROVED' && daysLeft !== null && daysLeft <= 0 && (
                      <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy}
                        onClick={() => run(() => commissionService.markAsProcessing(c.id), 'Moved to ready to pay', "Couldn't move it")}>Release now</Button>
                    )}
                    {(stage.status === 'CALCULATED' || stage.status === 'APPROVED') && (
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:text-destructive" onClick={() => setRejecting(c)}>Reject</Button>
                    )}
                  </>
                ) },
            ]}
          />
      )}
      </div>
      <TablePager {...pager} />

      <Dialog open={confirm === 'pay'} onOpenChange={o => { if (!o) setConfirm(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Pay {picked.length} commission{picked.length === 1 ? '' : 's'}?</DialogTitle>
            <DialogDescription>
              {money(pickedTotal)} to {pickedAgents.length} agent{pickedAgents.length === 1 ? '' : 's'}, recorded as money out of the commission payout account. What an agent owes from returns is already taken off.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button mark={busy && 'busy'} onClick={() => run(() => commissionService.payBatch({ commissionIds: [...selected] }), `Paid ${picked.length} commission${picked.length === 1 ? '' : 's'}`, 'Payment failed', [...selected])}>Pay {money(pickedTotal)}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirm === 'statement'} onOpenChange={o => { if (!o) setConfirm(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Make payout statement{pickedAgents.length > 1 ? 's' : ''}?</DialogTitle>
            <DialogDescription>
              One statement per agent ({pickedAgents.length}), listing every paid commission of theirs not yet on a statement. Nothing is paid again; it's the document you send the agent.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button mark={busy && 'busy'} onClick={() => run(() => payoutService.createPayoutBatch(pickedAgents), 'Payout statement made: see Payouts', "Couldn't make the statement")}>Make statement</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={o => { if (!o) { setRejecting(null); setReason('') } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject commission on {rejecting?.orderNumber}?</DialogTitle>
            <DialogDescription>{rejecting && `${money(rejecting.commissionAmount)} for ${rejecting.agentCode}. The agent is told why.`}</DialogDescription>
          </DialogHeader>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Reason</Label>
            <Input aria-label="Reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Order was a duplicate" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejecting(null); setReason('') }}>Cancel</Button>
            <Button variant="destructive" disabled={!reason.trim()} mark={busy && 'busy'}
              onClick={() => rejecting && run(() => commissionService.rejectCommission(rejecting.id, reason.trim()), 'Commission rejected', "Couldn't reject it", [rejecting.id])}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Payout statements: paid commissions grouped per agent, with a PDF to send them. */
export function PayoutsPanel() {
  const { ref, result, loading, reload, pager } = useServerPage(
    async (page, size) => ({ page: await payoutService.getPage(page, size) }), '', "Couldn't load payouts")
  const [busy, setBusy] = useState<string | null>(null)

  const markSent = async (p: Payout) => {
    setBusy(p.id)
    try { await payoutService.processPayout(p.id); toast.success('Marked as sent'); reload() }
    catch (err) { toast.error(errorMessage(err, "Couldn't update the statement")) }
    finally { setBusy(null) }
  }
  const pdf = async (p: Payout) => {
    setBusy(p.id)
    try {
      const url = URL.createObjectURL(await payoutService.downloadPayoutPdf(p.id))
      const a = document.createElement('a')
      a.href = url; a.download = `payout-${p.agentName.replace(/\s+/g, '-').toLowerCase()}-${(p.createdAt ?? '').slice(0, 10)}.pdf`; a.click()
      URL.revokeObjectURL(url)
    } catch (err) { toast.error(errorMessage(err, "Couldn't download the PDF")) }
    finally { setBusy(null) }
  }

  return (
    <div className="flex h-full flex-col bg-card border border-border rounded-xl overflow-hidden" data-testid="payouts">
      <div className="shrink-0 px-4 py-3 border-b border-border">
        <h3 className="type-card-title text-foreground">Payout statements <span className="text-xs font-normal text-muted-foreground">· {loading ? '…' : pager.total}</span></h3>
        <p className="text-xs text-muted-foreground">Make them from the Paid tab. Download the PDF, send it to the agent, then mark it sent.</p>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto">
      {loading ? <div className="p-4 space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-8" />)}</div> : (
        <DataTable
            rows={result?.page.content ?? []}
            getRowKey={(p) => p.id}
            rowProps={() => ({ 'data-testid': 'payout-row' })}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">No payout statements yet.</div>
            }
            columns={[
              { id: 'agent', header: 'Agent', className: 'text-sm font-medium whitespace-nowrap',
                cell: (p) => (
                  <>
                    {p.agentName}
                  </>
                ) },
              { id: 'made', header: 'Made', className: 'text-sm whitespace-nowrap',
                cell: (p) => (
                  <>
                    {day(p.createdAt)}
                  </>
                ) },
              { id: 'commissions', header: 'Commissions', align: 'right', className: 'tabular-nums text-sm',
                cell: (p) => (
                  <>
                    {p.commissionIds.length}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums text-sm font-medium whitespace-nowrap',
                cell: (p) => (
                  <>
                    {money(p.totalAmount)}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (p) => (
                  <>
                    {p.status === 'PROCESSED'
                    ? <Badge variant="success">Sent {p.paidAt ? day(p.paidAt) : ''}</Badge>
                    : <Badge variant="warning">Not sent</Badge>}
                  </>
                ) },
              { id: 'c5', header: '', align: 'right', width: 'w-[1%]', className: 'whitespace-nowrap',
                cell: (p) => (
                  <>
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={busy === p.id} onClick={() => pdf(p)}><Download className="h-3.5 w-3.5" /> PDF</Button>
                    {p.status !== 'PROCESSED' && <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy === p.id} onClick={() => markSent(p)}>Mark sent</Button>}
                  </>
                ) },
            ]}
          />
      )}
      </div>
      <TablePager {...pager} />
    </div>
  )
}
