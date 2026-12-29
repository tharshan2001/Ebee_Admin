import { GlideHighlight } from '@/components/ui/glide-highlight'
import { isoDay } from '@/lib/date'
import { useCallback, useEffect, useState } from 'react'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { PlusIcon, ExternalLinkIcon, UploadIcon, XIcon } from '@animateicons/react/lucide'
import { OverdrawnNote } from '@/components/finance/OverdrawnNote'
import { ApprovalQueue, PayFromSelect } from '@/components/expenses/ApprovalQueue'
import { DiscountDetails } from '@/components/expenses/DiscountDetails'
import { ExpenseList } from '@/components/expenses/ExpenseList'
import { day, money, statusVariant } from '@/components/expenses/expenseFormat'
import { useExpenseAccounts } from '@/components/expenses/useExpenseAccounts'
import { StatStrip } from '@/components/finance/StatStrip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/lib/toast'
import { trackUpload } from '@/lib/uploadToast'
import { cn } from '@/lib/utils'
import {
  expenseService, EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory, type ExpenseResponse, type ExpenseSummary,
} from '@/services/expenseService'
import { useAuthStore } from '@/stores/authStore'

const emptyForm = () => ({ category: '' as ExpenseCategory | '', amount: '', distanceKm: '', description: '', dateIncurred: isoDay() })

/** Expenses: admins approve what is waiting or browse everything; others see their own. */
export default function Expenses() {
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore(s => s.user)
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
  const view = isAdmin && searchParams.get('view') !== 'all' ? 'approve' : 'all'
  const mode = searchParams.get('mode')
  const expenseId = searchParams.get('id')

  const [summary, setSummary] = useState<ExpenseSummary | null>(null)
  // Bumped whenever an expense changes, so the lists and totals fetch again.
  const [version, setVersion] = useState(0)
  const changed = useCallback(() => setVersion(v => v + 1), [])
  // Goes up when someone else adds or decides an expense. Lists reload in place, keeping their page.
  const [live, setLive] = useState(0)
  useLiveSignal('/topic/expenses', () => setLive(n => n + 1))
  const [loadedExpense, setLoadedExpense] = useState<ExpenseResponse | null>(null)
  const selectedExpense = loadedExpense && loadedExpense.id === expenseId ? loadedExpense : null
  const detailLoading = mode === 'view' && !selectedExpense

  const [createForm, setCreateForm] = useState(emptyForm)
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [creating, setCreating] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const { accounts, defaultId } = useExpenseAccounts(isAdmin)
  const [payFrom, setPayFrom] = useState<string | null>(null)
  const [createFrom, setCreateFrom] = useState<string | null>(null)

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined) next.delete(key)
        else next.set(key, value)
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    expenseService.getSummary().then(s => { if (!cancelled) setSummary(s) }).catch(() => {})
    return () => { cancelled = true }
  }, [isAdmin, version, live])

  useEffect(() => {
    if (mode !== 'view' || !expenseId) return
    let cancelled = false
    expenseService.getExpenseById(expenseId)
      .then(data => { if (!cancelled) setLoadedExpense(data) })
      .catch(() => {
        if (cancelled) return
        toast.error("Couldn't load expense")
        updateSearchParams({ mode: undefined, id: undefined })
      })
    return () => { cancelled = true }
  }, [mode, expenseId, updateSearchParams, version, live])

  const open = (id: string) => updateSearchParams({ mode: 'view', id })
  const closeModal = () => {
    updateSearchParams({ mode: undefined, id: undefined })
    setRejectReason('')
    setCancelReason('')
    setCreateForm(emptyForm())
    setCreateFrom(null)
    setReceiptFile(null)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createForm.category || !createForm.amount || !createForm.description || !createForm.dateIncurred) {
      toast.error('All required fields needed')
      return
    }
    const isMileage = createForm.category === 'MILEAGE'
    if (isMileage && !(Number(createForm.distanceKm) > 0)) {
      toast.error('Enter a distance above 0 km')
      return
    }
    setCreating(true)
    const upload = receiptFile ? trackUpload(receiptFile) : null
    try {
      await expenseService.createExpense(
        {
          category: createForm.category as ExpenseCategory,
          amount: parseFloat(createForm.amount),
          description: createForm.description,
          dateIncurred: createForm.dateIncurred,
          distanceKm: isMileage ? Number(createForm.distanceKm) : undefined,
          accountId: isAdmin ? (createFrom ?? defaultId) || undefined : undefined,
        },
        receiptFile || undefined,
        upload?.onProgress,
      )
      toast.success('Expense created')
      closeModal()
      changed()
    } catch (err: unknown) {
      console.error('[Expenses] Failed to create expense:', err)
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr?.response?.data?.message || 'Could not create expense.')
    } finally {
      upload?.dismiss()
      setCreating(false)
    }
  }

  const handleApprove = async () => {
    if (!selectedExpense) return
    setActionLoading(true)
    try {
      const updated = await expenseService.approveExpense(selectedExpense.id, (payFrom ?? defaultId) || undefined)
      setLoadedExpense(updated)
      toast.success('Expense approved')
      changed()
    } catch (err: unknown) {
      console.error('[Expenses] Failed to approve expense:', err)
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr?.response?.data?.message || 'Could not approve expense.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleCancel = async () => {
    if (!selectedExpense || !cancelReason.trim()) return
    setActionLoading(true)
    try {
      const updated = await expenseService.cancelExpense(selectedExpense.id, cancelReason.trim())
      setLoadedExpense(updated)
      toast.success('Expense cancelled and the money returned')
      changed()
      setCancelReason('')
    } catch (err: unknown) {
      console.error('[Expenses] Failed to cancel expense:', err)
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr?.response?.data?.message || 'Could not cancel expense.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!selectedExpense) return
    setActionLoading(true)
    try {
      const updated = await expenseService.rejectExpense(selectedExpense.id, rejectReason || undefined)
      setLoadedExpense(updated)
      toast.success('Expense rejected')
      changed()
      setRejectReason('')
    } catch (err: unknown) {
      console.error('[Expenses] Failed to reject expense:', err)
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr?.response?.data?.message || 'Could not reject expense.')
    } finally {
      setActionLoading(false)
    }
  }

  const tabs = [['approve', `To approve${summary ? ` (${summary.pendingCount})` : ''}`], ['all', 'All expenses']] as const

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {isAdmin && (
        <StatStrip stats={[
          { label: 'Waiting for approval', value: money(summary?.pendingAmount ?? 0), hint: `${summary?.pendingCount ?? 0} expenses`, tone: summary?.pendingCount ? 'warn' : undefined },
          { label: 'Approved this month', value: money(summary?.approvedThisMonth ?? 0) },
          { label: 'Approved last month', value: money(summary?.approvedLastMonth ?? 0) },
        ]} />
      )}

      <div className="flex items-center justify-between gap-3">
        {isAdmin ? (
          <div role="tablist" aria-label="Expenses" className="inline-flex gap-1 rounded-lg bg-muted p-1">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={view === key}
                onClick={() => updateSearchParams({ view: key === 'approve' ? undefined : key })}
                className={cn('relative isolate h-7 rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  view === key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {view === key && <GlideHighlight group="expenses" />}
                {label}
              </button>
            ))}
          </div>
        ) : <p className="text-sm text-muted-foreground">Expenses you have submitted.</p>}
        <Button size="sm" className="h-8 gap-1.5" onClick={() => updateSearchParams({ mode: 'create' })}>
          <PlusIcon className="h-4 w-4" />
          New Expense
        </Button>
      </div>

      {view === 'approve'
        ? <ApprovalQueue accounts={accounts} defaultId={defaultId} live={live} version={version} onChanged={changed} onOpen={open} />
        : <ExpenseList mine={!isAdmin} live={live} version={version} onOpen={open} />}

      {/* Create Expense Dialog */}
      <Dialog open={mode === 'create'} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Expense</DialogTitle>
            <DialogDescription>Submit a new expense entry</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Category *</Label>
              <Select
                items={EXPENSE_CATEGORY_LABELS}
                value={createForm.category}
                onValueChange={(v) => setCreateForm({ ...createForm, category: v as ExpenseCategory })}
              >
                <SelectTrigger className="w-full h-8 text-sm">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Amount (LKR) *</Label>
                <Input aria-label="Amount (LKR)"
                  type="number" min="0" step="0.01"
                  value={createForm.amount}
                  onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                  placeholder="0.00"
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Date *</Label>
                <Input aria-label="Date"
                  type="date"
                  value={createForm.dateIncurred}
                  onChange={(e) => setCreateForm({ ...createForm, dateIncurred: e.target.value })}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            {createForm.category === 'MILEAGE' && (
              <div>
                <Label htmlFor="expense-distance" className="text-xs text-muted-foreground mb-1.5 block">Distance (km) *</Label>
                <Input
                  id="expense-distance"
                  type="number" min="0.01" step="0.01"
                  value={createForm.distanceKm}
                  onChange={(e) => setCreateForm({ ...createForm, distanceKm: e.target.value })}
                  placeholder="0"
                  className="h-8 text-sm"
                />
              </div>
            )}
            {isAdmin && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground block">Paid from</Label>
                <PayFromSelect accounts={accounts} value={createFrom ?? defaultId} onChange={setCreateFrom} defaultId={defaultId} />
                <OverdrawnNote account={accounts.find(a => a.id === (createFrom ?? defaultId))} amount={parseFloat(createForm.amount) || 0} />
              </div>
            )}
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Description *</Label>
              <Textarea aria-label="Description"
                value={createForm.description}
                onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                placeholder="Explain this expense..."
                className="min-h-[80px] max-h-40 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Receipt (optional)</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => document.getElementById('receipt-upload')?.click()}
                >
                  <UploadIcon className="h-3.5 w-3.5" />
                  {receiptFile ? 'Change File' : 'Upload Receipt'}
                </Button>
                <input
                  id="receipt-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx,.xlsx"
                  className="hidden"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                />
                {receiptFile && (
                  <>
                    <span className="text-xs text-muted-foreground truncate max-w-[150px]">{receiptFile.name}</span>
                    <button aria-label="Close" type="button" onClick={() => setReceiptFile(null)} className="text-muted-foreground hover:text-foreground">
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={closeModal}>Cancel</Button>
              <Button type="submit" size="sm" disabled={creating}>
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Expense Dialog */}
      <Dialog open={mode === 'view' && !!selectedExpense} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{!selectedExpense?.orderId ? 'Expense Details' : selectedExpense.correctsId ? 'Discount taken back' : 'Discount'}</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : selectedExpense?.orderId ? (
            <DiscountDetails key={selectedExpense.id} expense={selectedExpense} canUndo={isAdmin} onUndone={changed} />
          ) : selectedExpense ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Category</p>
                  <Badge variant="outline" className="mt-1 font-normal">
                    {EXPENSE_CATEGORY_LABELS[selectedExpense.category]}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Status</p>
                  <Badge variant={statusVariant(selectedExpense.status)} className="mt-1 capitalize">
                    {selectedExpense.status.toLowerCase()}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Amount</p>
                  <p className="text-sm font-medium mt-1">{money(selectedExpense.amount)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Date Incurred</p>
                  <p className="text-sm mt-1">{day(selectedExpense.dateIncurred)}</p>
                </div>
                {selectedExpense.distanceKm != null && (
                  <div>
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Distance</p>
                    <p className="text-sm mt-1">{selectedExpense.distanceKm.toLocaleString('en-US')} km</p>
                  </div>
                )}
              </div>

              <Separator />

              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Description</p>
                <p className="text-sm mt-1">{selectedExpense.description}</p>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Submitted By</p>
                  <p className="text-sm mt-1">{selectedExpense.createdByName}</p>
                  <p className="text-xs text-muted-foreground">{selectedExpense.createdByEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Submitted On</p>
                  <p className="text-sm mt-1">{day(selectedExpense.createdAt)}</p>
                </div>
              </div>

              {selectedExpense.driverName && (
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Driver</p>
                  <p className="text-sm mt-1">{selectedExpense.driverName}</p>
                </div>
              )}

              {selectedExpense.approvedByName && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Approved/Rejected By</p>
                    <p className="text-sm mt-1">{selectedExpense.approvedByName}</p>
                  </div>
                  {selectedExpense.approvedAt && (
                    <div>
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Action Date</p>
                      <p className="text-sm mt-1">{day(selectedExpense.approvedAt)}</p>
                    </div>
                  )}
                </div>
              )}

              {selectedExpense.rejectionReason && (
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                    {selectedExpense.status === 'CANCELLED' ? 'Cancellation Reason' : 'Rejection Reason'}
                  </p>
                  <p className={cn('text-sm mt-1', selectedExpense.status === 'REJECTED' && 'text-red-600')}>{selectedExpense.rejectionReason}</p>
                </div>
              )}

              {selectedExpense.receiptUrl && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-2">Receipt</p>
                    <a
                      href={selectedExpense.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                      View Receipt
                    </a>
                  </div>
                </>
              )}

              {isAdmin && selectedExpense.status === 'PENDING' && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Actions</p>
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">Pay from</Label>
                      <PayFromSelect accounts={accounts} value={payFrom ?? defaultId} onChange={setPayFrom} defaultId={defaultId} />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={handleApprove}
                        disabled={actionLoading}
                      >
                        {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10"
                        onClick={() => {
                          if (!rejectReason.trim()) {
                            toast.error('Reason required for rejection')
                            return
                          }
                          handleReject()
                        }}
                        disabled={actionLoading || !rejectReason.trim()}
                      >
                        {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                        Reject
                      </Button>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Rejection Reason</Label>
                      <Textarea aria-label="Rejection Reason"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Why is this expense being rejected?"
                        className="min-h-[60px] text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              {isAdmin && selectedExpense.status === 'APPROVED' && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Cancel this expense</p>
                    <p className="text-xs text-muted-foreground">
                      For a duplicate or a wrong amount. The money goes back to the account it was paid from, and the expense no longer counts in your reports.
                    </p>
                    <Textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Why is this expense being cancelled?"
                      aria-label="Cancellation reason"
                      className="min-h-[60px] text-sm"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10"
                      onClick={handleCancel}
                      disabled={actionLoading || !cancelReason.trim()}
                    >
                      {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                      Cancel expense
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
