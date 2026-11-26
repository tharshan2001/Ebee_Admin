import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ArrowLeft, Loader2, Pencil } from 'lucide-react'
import { UploadIcon, Trash2Icon, ExternalLinkIcon, DollarSignIcon, BoxIcon, ReplyIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AccountSelect from '@/components/finance/AccountSelect'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { purchaseOrderService, type PurchaseOrderResponse, type PurchaseOrderStatus, type PurchasePaymentStatus, type PurchasePaymentMethod } from '../services/purchaseOrderService'

const STATUS_VARIANTS: Record<PurchaseOrderStatus, 'neutral' | 'warning' | 'info' | 'success' | 'error'> = {
  DRAFT: 'neutral',
  PENDING: 'warning',
  APPROVED: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
  RETURNED: 'error',
  CANCELLED: 'error',
}

const NEXT_TRANSITIONS: Record<PurchaseOrderStatus, { status: PurchaseOrderStatus; label: string }[]> = {
  DRAFT: [{ status: 'PENDING', label: 'Submit' }],
  PENDING: [{ status: 'APPROVED', label: 'Approve' }, { status: 'CANCELLED', label: 'Cancel' }],
  APPROVED: [{ status: 'CANCELLED', label: 'Cancel' }],
  // Once stock has arrived the backend refuses cancel / return-all: use Close short or Return items.
  PARTIALLY_RECEIVED: [],
  RECEIVED: [],
  RETURNED: [],
  CANCELLED: [],
}

const STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  DRAFT: 'Draft', PENDING: 'Waiting for approval', APPROVED: 'Approved', PARTIALLY_RECEIVED: 'Partly received',
  RECEIVED: 'Received', RETURNED: 'Returned', CANCELLED: 'Cancelled',
}

const PAYMENT_LABELS: Record<PurchasePaymentStatus, string> = { PAID: 'Paid', PARTIALLY_PAID: 'Partly paid', UNPAID: 'Unpaid' }

const day = (s: string | null | undefined) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'

const PAYMENT_STATUS_VARIANTS: Record<PurchasePaymentStatus, 'success' | 'warning' | 'error'> = {
  PAID: 'success',
  PARTIALLY_PAID: 'warning',
  UNPAID: 'error',
}

export default function PurchaseOrderDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<PurchaseOrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [transitioning, setTransitioning] = useState<string | null>(null)
  const [confirmTransition, setConfirmTransition] = useState<PurchaseOrderStatus | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [deletingAttachment, setDeletingAttachment] = useState<string | null>(null)
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PurchasePaymentMethod>('CASH')
  const [paymentAccountId, setPaymentAccountId] = useState('')
  const [recordingPayment, setRecordingPayment] = useState(false)

  const [receiveDialogOpen, setReceiveDialogOpen] = useState(false)
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, number>>({})
  // Batch details per PO line for this receipt.
  const [receiveLots, setReceiveLots] = useState<Record<string, { lotNumber: string; expiryDate: string; manufacturedDate: string }>>({})
  const [closeShortOpen, setCloseShortOpen] = useState(false)
  const [closeShortReason, setCloseShortReason] = useState('')
  const [closingShort, setClosingShort] = useState(false)
  const [receivingItems, setReceivingItems] = useState(false)

  const [returnDialogOpen, setReturnDialogOpen] = useState(false)
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [returnReason, setReturnReason] = useState('')
  const [returningItems, setReturningItems] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    purchaseOrderService.getPurchaseOrderById(id)
      .then(setOrder)
      .catch(() => {
        toast.error("Couldn't load purchase order")
        navigate('/purchase-orders', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const handleTransition = async (newStatus: PurchaseOrderStatus) => {
    if (!order) return
    setTransitioning(newStatus)
    try {
      const updated = await purchaseOrderService.transitionStatus(order.id, newStatus)
      setOrder(updated)
      toast.success(`Purchase order ${newStatus.toLowerCase()}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update status")
    } finally {
      setTransitioning(null)
    }
  }

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !order) return
    setUploadingFile(true)
    try {
      const attachment = await purchaseOrderService.uploadAttachment(order.id, file)
      setOrder(prev => prev ? {
        ...prev,
        attachments: [...prev.attachments, attachment],
      } : prev)
      toast.success('Attachment uploaded')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't upload attachment")
    } finally {
      setUploadingFile(false)
      e.target.value = ''
    }
  }

  const handleDeleteAttachment = async (attachmentId: string) => {
    if (!order) return
    setDeletingAttachment(attachmentId)
    try {
      await purchaseOrderService.deleteAttachment(order.id, attachmentId)
      setOrder(prev => prev ? {
        ...prev,
        attachments: prev.attachments.filter(a => a.id !== attachmentId),
      } : prev)
      toast.success('Attachment deleted')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't delete attachment")
    } finally {
      setDeletingAttachment(null)
    }
  }

  const openPaymentDialog = () => {
    setPaymentAmount(order?.outstandingBalance ?? 0)
    setPaymentMethod('CASH')
    setPaymentAccountId('')
    setPaymentDialogOpen(true)
  }

  const handleRecordPayment = async () => {
    if (!order || paymentAmount <= 0) return
    setRecordingPayment(true)
    try {
      const updated = await purchaseOrderService.recordPayment(order.id, {
        amount: paymentAmount,
        paymentMethod,
        ...(paymentAccountId ? { accountId: paymentAccountId } : {}),
      })
      setOrder(updated)
      setPaymentDialogOpen(false)
      toast.success('Payment recorded')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't record payment")
    } finally {
      setRecordingPayment(false)
    }
  }

  const openReceiveDialog = () => {
    if (!order) return
    const initial: Record<string, number> = {}
    for (const item of order.items) {
      initial[item.id] = 0
    }
    setReceiveQuantities(initial)
    setReceiveLots({})
    setReceiveDialogOpen(true)
  }

  const handleReceiveItems = async () => {
    if (!order) return
    setReceivingItems(true)
    try {
      const items = Object.entries(receiveQuantities)
        .filter(([_, qty]) => qty > 0)
        .map(([itemId, qty]) => {
          const lot = receiveLots[itemId]
          return {
            itemId,
            receivedQuantity: qty,
            lotNumber: lot?.lotNumber.trim() || undefined,
            expiryDate: lot?.expiryDate || undefined,
            manufacturedDate: lot?.manufacturedDate || undefined,
          }
        })
      if (items.length === 0) {
        toast.error('Select at least one item to receive')
        setReceivingItems(false)
        return
      }
      const updated = await purchaseOrderService.receiveOrder(order.id, { items })
      setOrder(updated)
      setReceiveDialogOpen(false)
      toast.success('Items received successfully')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't receive items")
    } finally {
      setReceivingItems(false)
    }
  }

  const handleCloseShort = async () => {
    if (!order) return
    setClosingShort(true)
    try {
      const updated = await purchaseOrderService.closeShort(order.id, closeShortReason.trim() || undefined)
      setOrder(updated)
      setCloseShortOpen(false)
      toast.success('Closed short: the PO total is now what arrived')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't close the purchase order")
    } finally {
      setClosingShort(false)
    }
  }

  const openReturnDialog = () => {
    if (!order) return
    const initial: Record<string, number> = {}
    for (const item of order.items) {
      initial[item.id] = 0
    }
    setReturnQuantities(initial)
    setReturnReason('')
    setReturnDialogOpen(true)
  }

  const handleReturnItems = async () => {
    if (!order) return
    setReturningItems(true)
    try {
      const items = Object.entries(returnQuantities)
        .filter(([_, qty]) => qty > 0)
        .map(([itemId, qty]) => ({
          itemId,
          returnQuantity: qty,
        }))
      if (items.length === 0) {
        toast.error('Select at least one item to return')
        setReturningItems(false)
        return
      }
      const updated = await purchaseOrderService.returnItems(order.id, { items, reason: returnReason || undefined })
      setOrder(updated)
      setReturnDialogOpen(false)
      toast.success('Items returned successfully')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't return items")
    } finally {
      setReturningItems(false)
    }
  }

  const totalFormatted = (amount: number | null | undefined) =>
    amount != null
      ? `LKR ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'LKR 0.00'

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-2 shrink-0">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex-1 space-y-3"><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-48 w-full rounded-xl" /></div>
      </div>
    )
  }

  if (!order) return null

  const ordered = order.items.reduce((s, i) => s + i.quantity, 0)
  const received = order.items.reduce((s, i) => s + (i.receivedQuantity ?? 0), 0)
  const outstanding = order.outstandingBalance ?? 0
  const methodLabel = order.paymentMethod
    ? order.paymentMethod === 'BANK_TRANSFER' ? 'Bank transfer' : order.paymentMethod === 'CARD_PAYMENT' ? 'Card' : order.paymentMethod.charAt(0) + order.paymentMethod.slice(1).toLowerCase()
    : null
  const canPay = (order.paymentStatus === 'UNPAID' || order.paymentStatus === 'PARTIALLY_PAID') && outstanding > 0
  const runTransition = (status: PurchaseOrderStatus) =>
    status === 'CANCELLED' ? setConfirmTransition(status) : handleTransition(status)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/purchase-orders')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to purchase orders">
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">{order.poNumber}</h1>
              <Badge variant={STATUS_VARIANTS[order.status]}>{STATUS_LABELS[order.status]}</Badge>
            </div>
            <p className="text-xs"><span className="text-muted-foreground">Supplier: </span><span className="text-foreground font-medium">{order.supplierName}</span></p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {(order.status === 'APPROVED' || order.status === 'PARTIALLY_RECEIVED') && (
            <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={openReceiveDialog}>
              <BoxIcon size={14} /> Receive items
            </Button>
          )}
          {NEXT_TRANSITIONS[order.status].filter(a => a.status !== 'CANCELLED' && a.status !== 'RETURNED').map(action => (
            <Button key={action.status} size="sm" className="h-8 rounded-md" onClick={() => handleTransition(action.status)} disabled={transitioning === action.status}>
              {transitioning === action.status ? 'Working…' : action.label}
            </Button>
          ))}
          {(order.status === 'DRAFT' || order.status === 'PENDING') && (
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate('/purchase-orders/new', { state: { purchaseOrder: order } })}>
              <Pencil size={14} /> Edit
            </Button>
          )}
          {order.status === 'PARTIALLY_RECEIVED' && (
            <Button size="sm" variant="outline" className="h-8 rounded-md" data-testid="close-short-button" onClick={() => { setCloseShortReason(''); setCloseShortOpen(true) }}>
              Close short
            </Button>
          )}
          {order.status === 'RECEIVED' && (
            <Button size="sm" variant="outline" className="h-8 gap-1.5 rounded-md" onClick={openReturnDialog}>
              <ReplyIcon size={14} /> Return items
            </Button>
          )}
          {NEXT_TRANSITIONS[order.status].filter(a => a.status === 'CANCELLED' || a.status === 'RETURNED').map(action => (
            <Button key={action.status} size="sm" variant="outline" className="h-8 rounded-md text-destructive hover:text-destructive" onClick={() => runTransition(action.status)} disabled={transitioning === action.status}>
              {action.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 pb-6">
        {/* Summary strip */}
        <div className="grid grid-cols-5 gap-3 bg-card border border-border rounded-xl p-4" data-testid="po-summary">
          <div className="flex flex-col border-r border-border pr-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Total</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{totalFormatted(order.totalAmount)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Paid</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{totalFormatted(order.paidAmount)}</span>
            {order.paymentStatus && <span className="text-xs text-muted-foreground">{PAYMENT_LABELS[order.paymentStatus]}</span>}
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">We owe</span>
            <span className={cn('text-lg font-semibold tabular-nums', outstanding > 0 ? 'text-amber-700' : 'text-foreground')}>{totalFormatted(outstanding)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Received</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{received} of {ordered}</span>
            <span className="text-xs text-muted-foreground">{order.receivedAt ? `Done ${day(order.receivedAt)}` : 'units'}</span>
          </div>
          <div className="flex flex-col pl-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Created</span>
            <span className="text-lg font-semibold text-foreground">{day(order.createdAt)}</span>
            <span className="text-xs text-muted-foreground">by {order.createdByName}</span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5 items-start">
          {/* Items */}
          <div className="col-span-8 bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <BoxIcon size={14} className="text-muted-foreground" /> Items <span className="text-xs font-normal text-muted-foreground">· {order.items.length}</span>
              </h3>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="text-left px-4 py-2 font-medium">Product</th>
                  <th className="text-right px-3 py-2 font-medium">Ordered</th>
                  <th className="text-right px-3 py-2 font-medium">Received</th>
                  <th className="text-right px-3 py-2 font-medium">Returned</th>
                  <th className="text-right px-3 py-2 font-medium">Unit cost</th>
                  <th className="text-right px-4 py-2 font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map(item => (
                  <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5">
                      <span className="font-medium">{item.productName}</span>
                      <span className="block text-xs text-muted-foreground">{item.productItemCode}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{item.quantity}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{item.receivedQuantity ?? '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{item.returnedQuantity || '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{totalFormatted(item.unitPrice)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium whitespace-nowrap">{totalFormatted(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border">
                  <td colSpan={5} className="px-3 py-2.5 text-right text-sm font-medium">Total</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap">{totalFormatted(order.totalAmount)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="col-span-4 flex flex-col gap-5">
            {/* Payment */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <DollarSignIcon size={14} className="text-muted-foreground" /> Payment
                </h3>
                {canPay && (
                  <Button size="sm" className="h-7 text-xs gap-1" onClick={openPaymentDialog}>Record payment</Button>
                )}
              </div>
              <dl className="p-4 grid grid-cols-2 gap-x-4 gap-y-4">
                <div>
                  <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Status</dt>
                  <dd>{order.paymentStatus ? <Badge variant={PAYMENT_STATUS_VARIANTS[order.paymentStatus]}>{PAYMENT_LABELS[order.paymentStatus]}</Badge> : <span className="text-sm text-muted-foreground">—</span>}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Method</dt>
                  <dd className="text-sm text-foreground">{methodLabel ?? <span className="text-muted-foreground">—</span>}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Last paid</dt>
                  <dd className="text-sm text-foreground">{order.paidAt ? day(order.paidAt) : <span className="text-muted-foreground">—</span>}</dd>
                </div>
              </dl>
            </div>

            {/* Notes */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <h3 className="text-sm font-semibold text-foreground">Notes</h3>
              </div>
              <p className="p-4 text-sm text-foreground whitespace-pre-line">{order.notes?.trim() || <span className="text-muted-foreground">—</span>}</p>
            </div>

            {/* Attachments */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Attachments <span className="text-xs font-normal text-muted-foreground">· {order.attachments.length}</span></h3>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1 relative" disabled={uploadingFile}>
                  <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Upload attachment" onChange={handleUploadAttachment} disabled={uploadingFile} />
                  {uploadingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadIcon size={14} />}
                  Upload
                </Button>
              </div>
              {order.attachments.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No attachments.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {order.attachments.map(att => (
                    <li key={att.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                      <div className="min-w-0">
                        <a href={att.fileUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-foreground hover:text-primary flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{att.fileName}</span>
                          <ExternalLinkIcon size={14} className="shrink-0 text-muted-foreground" />
                        </a>
                        <span className="text-xs text-muted-foreground">
                          {att.fileSize != null ? `${(att.fileSize / 1024).toFixed(1)} KB · ` : ''}by {att.uploadedByName}
                        </span>
                      </div>
                      <Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-destructive shrink-0" aria-label={`Delete ${att.fileName}`}
                        onClick={() => handleDeleteAttachment(att.id)} disabled={deletingAttachment === att.id}>
                        {deletingAttachment === att.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2Icon size={14} />}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={!!confirmTransition} onOpenChange={o => { if (!o) setConfirmTransition(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel this purchase order?</DialogTitle>
            <DialogDescription>{`${order.poNumber} for ${order.supplierName} is cancelled and can't be received.`}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmTransition(null)}>Keep it</Button>
            <Button variant="destructive" onClick={() => { const st = confirmTransition; setConfirmTransition(null); if (st) handleTransition(st) }}>
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Short Dialog */}
      <Dialog open={closeShortOpen} onOpenChange={setCloseShortOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Close short</DialogTitle>
            <DialogDescription>
              Mark <strong>{order.poNumber}</strong> as fully received with what has arrived. The rest won't come; the PO total and
              what you owe the supplier become the value received.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label className="text-xs text-muted-foreground">Reason (optional)</Label>
            <Input value={closeShortReason} onChange={e => setCloseShortReason(e.target.value)} placeholder="e.g. Supplier out of stock" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setCloseShortOpen(false)}>Cancel</Button>
            <Button className="rounded-lg" onClick={handleCloseShort} disabled={closingShort} data-testid="close-short-confirm">
              {closingShort ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Close short
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receive Items Dialog */}
      <Dialog open={receiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Receive Items</DialogTitle>
            <DialogDescription>
              Specify quantities to receive for <strong>{order.poNumber}</strong>. Products that track expiry need an expiry date.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 max-h-80 overflow-y-auto">
            {order.items.map(item => {
              const received = item.receivedQuantity ?? 0
              // Returned units can't be received again (the backend counts them as used up).
              const remaining = item.quantity - received - (item.returnedQuantity ?? 0)
              const lot = receiveLots[item.id] ?? { lotNumber: '', expiryDate: '', manufacturedDate: '' }
              const setLot = (patch: Partial<typeof lot>) => setReceiveLots(prev => ({ ...prev, [item.id]: { ...lot, ...patch } }))
              return (
                <div key={item.id} className="space-y-2 border-b border-border/50 pb-3 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">Ordered: {item.quantity} | Received: {received} | Remaining: {remaining}</p>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    max={remaining}
                    className="w-20 h-8 text-sm text-right tabular-nums"
                    value={receiveQuantities[item.id] ?? 0}
                    onChange={e => {
                      const val = Math.min(remaining, Math.max(0, parseInt(e.target.value) || 0))
                      setReceiveQuantities(prev => ({ ...prev, [item.id]: val }))
                    }}
                  />
                </div>
                {(receiveQuantities[item.id] ?? 0) > 0 && (
                  <div className="grid grid-cols-3 gap-2" data-testid={`lot-fields-${item.id}`}>
                    <div>
                      <Label className="text-xs text-muted-foreground">Batch no.</Label>
                      <Input className="h-8 text-xs" value={lot.lotNumber} onChange={e => setLot({ lotNumber: e.target.value })} placeholder="Optional" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Expiry date</Label>
                      <Input type="date" className="h-8 text-xs" value={lot.expiryDate} onChange={e => setLot({ expiryDate: e.target.value })} />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Made on</Label>
                      <Input type="date" className="h-8 text-xs" value={lot.manufacturedDate} onChange={e => setLot({ manufacturedDate: e.target.value })} />
                    </div>
                  </div>
                )}
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setReceiveDialogOpen(false)}>Cancel</Button>
            <Button className="rounded-lg gap-1" onClick={handleReceiveItems} disabled={receivingItems}>
              {receivingItems ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <BoxIcon className="h-3.5 w-3.5" />
              )}
              Receive Items
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return Items Dialog */}
      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Return Items</DialogTitle>
            <DialogDescription>
              Specify quantities to return for <strong>{order.poNumber}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 max-h-72 overflow-y-auto">
            {order.items.map(item => {
              const received = item.receivedQuantity ?? 0
              const returned = item.returnedQuantity ?? 0
              const available = received - returned
              return (
                <div key={item.id} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">Received: {received} | Returned: {returned} | Available: {available}</p>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    max={available}
                    className="w-20 h-8 text-sm text-right tabular-nums"
                    value={returnQuantities[item.id] ?? 0}
                    onChange={e => {
                      const val = Math.min(available, Math.max(0, parseInt(e.target.value) || 0))
                      setReturnQuantities(prev => ({ ...prev, [item.id]: val }))
                    }}
                  />
                </div>
              )
            })}
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">Reason (optional)</label>
              <Input
                value={returnReason}
                onChange={e => setReturnReason(e.target.value)}
                className="h-9 text-sm"
                placeholder="e.g. Damaged goods, incorrect items..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setReturnDialogOpen(false)}>Cancel</Button>
            <Button className="rounded-lg gap-1" onClick={handleReturnItems} disabled={returningItems}>
              {returningItems ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ReplyIcon className="h-3.5 w-3.5" />
              )}
              Return Items
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Record a payment for <strong>{order.poNumber}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">Amount *</label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={paymentAmount}
                onChange={e => setPaymentAmount(parseFloat(e.target.value) || 0)}
                className="h-9 text-sm"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">Payment Method *</label>
              <Select value={paymentMethod} onValueChange={v => setPaymentMethod(v as PurchasePaymentMethod)}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  <SelectItem value="CREDIT">Credit</SelectItem>
                  <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <AccountSelect value={paymentAccountId} onChange={setPaymentAccountId} label="Paid from" id="po-payment-account" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
            <Button className="rounded-lg" onClick={handleRecordPayment} disabled={recordingPayment || paymentAmount <= 0}>
              {recordingPayment ? 'Recording...' : 'Record Payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
