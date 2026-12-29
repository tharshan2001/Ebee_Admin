import { useState, useEffect } from 'react'
import { isoDay } from '@/lib/date'
import { TableCell, TableRow } from '@/components/ui/table'
import { DataTable } from '@/components/ui/data-table'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { isServerFailure } from '@/lib/pageLoad'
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
import { findCostChanges, type CostChange } from '@/lib/costChange'
import CostChangeDialog from '@/components/purchasing/CostChangeDialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { purchaseOrderService, type PurchaseOrderResponse, type PurchaseOrderStatus, type PurchasePaymentStatus, type PurchasePaymentMethod } from '../services/purchaseOrderService'

const STATUS_VARIANTS: Record<PurchaseOrderStatus, 'neutral' | 'warning' | 'info' | 'success' | 'error'> = {
  ORDERED: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
  RETURNED: 'error',
  CANCELLED: 'error',
}

const NEXT_TRANSITIONS: Record<PurchaseOrderStatus, { status: PurchaseOrderStatus; label: string }[]> = {
  ORDERED: [{ status: 'CANCELLED', label: 'Cancel' }],
  // Once stock has arrived the backend refuses cancel / return-all: use Close short or Return items.
  PARTIALLY_RECEIVED: [],
  RECEIVED: [],
  RETURNED: [],
  CANCELLED: [],
}

const STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  ORDERED: 'Ordered', PARTIALLY_RECEIVED: 'Partly received',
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

  const [refundDialogOpen, setRefundDialogOpen] = useState(false)
  const [refundAmount, setRefundAmount] = useState(0)
  const [refundMethod, setRefundMethod] = useState<PurchasePaymentMethod>('CASH')
  const [refundAccountId, setRefundAccountId] = useState('')
  const [recordingRefund, setRecordingRefund] = useState(false)

  const [receiveDialogOpen, setReceiveDialogOpen] = useState(false)
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, number>>({})
  // Batch details per PO line for this receipt.
  const [receiveLots, setReceiveLots] = useState<Record<string, { lotNumber: string; expiryDate: string; manufacturedDate: string }>>({})
  const [closeShortOpen, setCloseShortOpen] = useState(false)
  const [closeShortReason, setCloseShortReason] = useState('')
  const [closingShort, setClosingShort] = useState(false)
  const [receivingItems, setReceivingItems] = useState(false)
  const [costChanges, setCostChanges] = useState<CostChange[] | null>(null)

  const [returnDialogOpen, setReturnDialogOpen] = useState(false)
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [returnReason, setReturnReason] = useState('')
  const [returningItems, setReturningItems] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    purchaseOrderService.getPurchaseOrderById(id)
      .then(setOrder)
      .catch((err: unknown) => {
        toast.error("Couldn't load purchase order")
        if (isServerFailure(err)) return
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

  const openRefundDialog = (amount: number) => {
    setRefundAmount(amount)
    setRefundMethod('CASH')
    setRefundAccountId('')
    setRefundDialogOpen(true)
  }

  const handleRecordRefund = async () => {
    if (!order || refundAmount <= 0) return
    setRecordingRefund(true)
    try {
      const updated = await purchaseOrderService.recordRefund(order.id, {
        amount: refundAmount,
        paymentMethod: refundMethod,
        ...(refundAccountId ? { accountId: refundAccountId } : {}),
      })
      setOrder(updated)
      setRefundDialogOpen(false)
      toast.success('Refund recorded')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't record refund")
    } finally {
      setRecordingRefund(false)
    }
  }

  const openReceiveDialog = () => {
    if (!order) return
    const initial: Record<string, number> = {}
    for (const item of order.items) {
      // Prefilled with what is still to come; returned units can't be received again.
      initial[item.id] = Math.max(item.quantity - (item.receivedQuantity ?? 0) - (item.returnedQuantity ?? 0), 0)
    }
    setReceiveQuantities(initial)
    setReceiveLots({})
    setReceiveDialogOpen(true)
  }

  /** Without {@link approved}, asks first when the purchase would change a cost price. */
  const handleReceiveItems = async (approved?: Record<string, number>) => {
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
            newCostPrice: approved?.[order.items.find(i => i.id === itemId)?.productId ?? ''],
          }
        })
      if (items.length === 0) {
        toast.error('Select at least one item to receive')
        setReceivingItems(false)
        return
      }
      if (!approved) {
        const changes = await findCostChanges(order.items
          .map(i => ({ productId: i.productId, productName: i.productName, quantity: receiveQuantities[i.id] ?? 0, unitPrice: i.unitPrice }))
          .filter(i => i.quantity > 0))
        if (changes.length > 0) { setCostChanges(changes); return }
      }
      const updated = await purchaseOrderService.receiveOrder(order.id, { items })
      setOrder(updated)
      setCostChanges(null)
      setReceiveDialogOpen(false)
      toast.success('Items received')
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
      toast.success('Items returned')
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
  const returnedUnits = order.items.reduce((s, i) => s + (i.returnedQuantity ?? 0), 0)
  const returnedAmount = order.returnedAmount ?? 0
  // The order as it stands after returns; paid and owed are measured against this.
  const netTotal = order.status === 'CANCELLED' ? 0 : order.totalAmount - returnedAmount
  // Paid more than the net total: the supplier owes the difference back.
  const refundDue = Math.max((order.paidAmount ?? 0) - netTotal, 0)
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
              <h2 className="type-page-title text-foreground truncate">{order.poNumber}</h2>
              <Badge variant={STATUS_VARIANTS[order.status]}>{STATUS_LABELS[order.status]}</Badge>
            </div>
            <p className="text-xs"><span className="text-muted-foreground">Supplier: </span><span className="text-foreground font-medium">{order.supplierName}</span></p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {(order.status === 'ORDERED' || order.status === 'PARTIALLY_RECEIVED') && (
            <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={openReceiveDialog}>
              <BoxIcon size={14} /> Receive items
            </Button>
          )}
          {order.status === 'ORDERED' && (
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
            <span className="text-lg font-semibold text-foreground tabular-nums">{totalFormatted(netTotal)}</span>
            {returnedAmount > 0 && <span className="text-xs text-muted-foreground">{totalFormatted(returnedAmount)} returned</span>}
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Paid</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{totalFormatted(order.paidAmount)}</span>
            {order.paymentStatus && <span className="text-xs text-muted-foreground">{PAYMENT_LABELS[order.paymentStatus]}</span>}
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">{refundDue > 0 ? 'Refund due' : 'We owe'}</span>
            <span className={cn('text-lg font-semibold tabular-nums', outstanding > 0 || refundDue > 0 ? 'text-amber-700' : 'text-foreground')}>{totalFormatted(refundDue > 0 ? refundDue : outstanding)}</span>
            {refundDue > 0 && <span className="text-xs text-muted-foreground">Supplier owes you</span>}
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Received</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{received - returnedUnits} of {ordered}</span>
            <span className="text-xs text-muted-foreground">{returnedUnits > 0 ? `${returnedUnits} returned` : order.receivedAt ? `Done ${day(order.receivedAt)}` : 'units'}</span>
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
              <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                <BoxIcon size={14} className="text-muted-foreground" /> Items <span className="text-xs font-normal text-muted-foreground">· {order.items.length}</span>
              </h3>
            </div>
            <DataTable
            tableClassName="[&_td]:px-3 [&_th]:px-3"
            rows={order.items}
            getRowKey={(item) => item.id}
            footer={
              <>
{returnedAmount > 0 && (
                  <>
                    <TableRow>
                      <TableCell colSpan={6} className="text-right text-sm text-muted-foreground">Ordered</TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap text-muted-foreground">{totalFormatted(order.totalAmount)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={6} className="text-right text-sm text-muted-foreground">Returned</TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap text-muted-foreground">−{totalFormatted(returnedAmount)}</TableCell>
                    </TableRow>
                  </>
                )}
                <TableRow>
                  <TableCell colSpan={6} className="text-right text-sm font-medium">Total</TableCell>
                  <TableCell className="text-right tabular-nums font-semibold whitespace-nowrap">{totalFormatted(netTotal)}</TableCell>
                </TableRow>
              </>
            }
            columns={[
              { id: 'product', header: 'Product',
                cell: (item) => (
                  <>
                    <span className="font-medium">{item.productName}</span>
                    <span className="block text-xs text-muted-foreground">{item.productItemCode}</span>
                  </>
                ) },
              { id: 'ordered', header: 'Ordered', align: 'right', className: 'tabular-nums',
                cell: (item) => (
                  <>
                    {item.quantity}
                  </>
                ) },
              { id: 'received', header: 'Received', align: 'right', className: 'tabular-nums',
                cell: (item) => (
                  <>
                    {item.receivedQuantity ?? '—'}
                  </>
                ) },
              { id: 'remaining', header: 'Remaining', align: 'right', className: 'tabular-nums',
                cell: (item) => (
                  <>
                    {Math.max(item.quantity - (item.receivedQuantity ?? 0) - (item.returnedQuantity ?? 0), 0) || '—'}
                  </>
                ) },
              { id: 'returned', header: 'Returned', align: 'right', className: 'tabular-nums text-muted-foreground',
                cell: (item) => (
                  <>
                    {item.returnedQuantity || '—'}
                  </>
                ) },
              { id: 'unit-cost', header: 'Unit cost', align: 'right', className: 'tabular-nums whitespace-nowrap',
                cell: (item) => (
                  <>
                    {totalFormatted(item.unitPrice)}
                  </>
                ) },
              { id: 'subtotal', header: 'Subtotal', align: 'right', className: 'tabular-nums font-medium whitespace-nowrap',
                cell: (item) => (
                  <>
                    {totalFormatted(item.subtotal)}
                  </>
                ) },
            ]}
          />
          </div>

          <div className="col-span-4 flex flex-col gap-5">
            {/* Payment */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                  <DollarSignIcon size={14} className="text-muted-foreground" /> Payment
                </h3>
                {canPay && (
                  <Button size="sm" className="h-7 text-xs gap-1" onClick={openPaymentDialog}>Record payment</Button>
                )}
                {refundDue > 0 && (
                  <Button size="sm" className="h-7 text-xs gap-1" onClick={() => openRefundDialog(refundDue)}>Record refund</Button>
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
                <h3 className="type-card-title text-foreground">Notes</h3>
              </div>
              <p className="p-4 text-sm text-foreground whitespace-pre-line">{order.notes?.trim() || <span className="text-muted-foreground">—</span>}</p>
            </div>

            {/* Attachments */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <h3 className="type-card-title text-foreground">Attachments <span className="text-xs font-normal text-muted-foreground">· {order.attachments.length}</span></h3>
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
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel this order?</DialogTitle>
            <DialogDescription>{order.poNumber} for {order.supplierName} can't be received once it's cancelled.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmTransition(null)}>Keep it</Button>
            <Button variant="destructive" onClick={() => { const st = confirmTransition; setConfirmTransition(null); if (st) handleTransition(st) }}>
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={closeShortOpen} onOpenChange={setCloseShortOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Close short</DialogTitle>
            <DialogDescription>
              {order.poNumber} will count as received with what has arrived. The rest won't come, and the total becomes the value received.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Reason (optional)</Label>
            <Input aria-label="Reason (optional)" value={closeShortReason} onChange={e => setCloseShortReason(e.target.value)} placeholder="Supplier out of stock" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseShortOpen(false)}>Cancel</Button>
            <Button onClick={handleCloseShort} disabled={closingShort} data-testid="close-short-confirm">
              {closingShort && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Close short
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {costChanges && (
        <CostChangeDialog changes={costChanges} saving={receivingItems}
          onBack={() => setCostChanges(null)} onReceive={approved => void handleReceiveItems(approved)} />
      )}

      <Dialog open={receiveDialogOpen && !costChanges} onOpenChange={setReceiveDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Receive items</DialogTitle>
            <DialogDescription>{order.poNumber} · enter what has arrived. Products that track expiry need an expiry date.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {order.items.filter(i => i.quantity - (i.receivedQuantity ?? 0) - (i.returnedQuantity ?? 0) > 0).map(item => {
              const received = item.receivedQuantity ?? 0
              // Returned units can't be received again (the backend counts them as used up).
              const remaining = Math.max(item.quantity - received - (item.returnedQuantity ?? 0), 0)
              const qty = receiveQuantities[item.id] ?? 0
              const lot = receiveLots[item.id] ?? { lotNumber: '', expiryDate: '', manufacturedDate: '' }
              const setLot = (patch: Partial<typeof lot>) => setReceiveLots(prev => ({ ...prev, [item.id]: { ...lot, ...patch } }))
              return (
                <div key={item.id} className="space-y-2 px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">{remaining} of {item.quantity} still to come</p>
                    </div>
                    <Input
                      type="number" step="any" min={0} max={remaining} aria-label={`Receive ${item.productName}`}
                      className="h-8 w-24 text-right text-sm tabular-nums"
                      value={qty}
                      onChange={e => {
                        const val = Math.min(remaining, Math.max(0, parseFloat(e.target.value) || 0))
                        setReceiveQuantities(prev => ({ ...prev, [item.id]: val }))
                      }}
                    />
                  </div>
                  {qty > 0 && (
                    <div className="grid grid-cols-3 gap-2" data-testid={`lot-fields-${item.id}`}>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Batch no.</Label>
                        <Input aria-label="Batch no." className="h-8 text-xs" value={lot.lotNumber} onChange={e => setLot({ lotNumber: e.target.value })} placeholder="Optional" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Expiry date</Label>
                        <Input aria-label="Expiry date" type="date" className="h-8 text-xs" value={lot.expiryDate} onChange={e => setLot({ expiryDate: e.target.value })} />
                        {lot.expiryDate && lot.expiryDate < isoDay() && <p className="mt-1 text-xs text-destructive" role="alert">Already expired</p>}
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Made on</Label>
                        <Input aria-label="Made on" type="date" className="h-8 text-xs" value={lot.manufacturedDate} onChange={e => setLot({ manufacturedDate: e.target.value })} />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiveDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleReceiveItems()} disabled={receivingItems}>
              {receivingItems && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Receive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Return items</DialogTitle>
            <DialogDescription>{order.poNumber} · enter what goes back to the supplier.</DialogDescription>
          </DialogHeader>
          <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {order.items.filter(i => (i.receivedQuantity ?? 0) - (i.returnedQuantity ?? 0) > 0).map(item => {
              const received = item.receivedQuantity ?? 0
              const available = Math.max(received - (item.returnedQuantity ?? 0), 0)
              return (
                <div key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">{available} available to return</p>
                  </div>
                  <Input
                    type="number" step="any" min={0} max={available} aria-label={`Return ${item.productName}`}
                    className="h-8 w-24 text-right text-sm tabular-nums"
                    value={returnQuantities[item.id] ?? 0}
                    onChange={e => {
                      const val = Math.min(available, Math.max(0, parseFloat(e.target.value) || 0))
                      setReturnQuantities(prev => ({ ...prev, [item.id]: val }))
                    }}
                  />
                </div>
              )
            })}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Reason (optional)</Label>
            <Input aria-label="Reason (optional)" value={returnReason} onChange={e => setReturnReason(e.target.value)} placeholder="Damaged goods" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleReturnItems} disabled={returningItems}>
              {returningItems && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={refundDialogOpen} onOpenChange={setRefundDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Record supplier refund</DialogTitle>
            <DialogDescription>{order.poNumber} · {totalFormatted(refundDue)} is owed back by {order.supplierName}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Amount received</Label>
              <Input aria-label="Amount received" type="number" min="0" step="0.01" max={refundDue} value={refundAmount}
                onChange={e => setRefundAmount(parseFloat(e.target.value) || 0)} placeholder="0.00" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Received by</Label>
              <Select value={refundMethod} onValueChange={v => setRefundMethod(v as PurchasePaymentMethod)}>
                <SelectTrigger><SelectValue placeholder="Select method" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank transfer</SelectItem>
                  <SelectItem value="CARD_PAYMENT">Card payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <AccountSelect value={refundAccountId} onChange={setRefundAccountId} label="Received into" id="po-refund-account" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRefundDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleRecordRefund} disabled={recordingRefund || refundAmount <= 0 || refundAmount > refundDue}>
              {recordingRefund ? 'Recording…' : 'Record refund'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>{order.poNumber} · {totalFormatted(order.outstandingBalance)} still owed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Amount</Label>
              <Input aria-label="Amount" type="number" min="0" step="0.01" value={paymentAmount}
                onChange={e => setPaymentAmount(parseFloat(e.target.value) || 0)} placeholder="0.00" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Payment method</Label>
              <Select value={paymentMethod} onValueChange={v => setPaymentMethod(v as PurchasePaymentMethod)}>
                <SelectTrigger><SelectValue placeholder="Select method" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank transfer</SelectItem>
                  <SelectItem value="CARD_PAYMENT">Card payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <AccountSelect value={paymentAccountId} onChange={setPaymentAccountId} label="Paid from" id="po-payment-account" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleRecordPayment} disabled={recordingPayment || paymentAmount <= 0}>
              {recordingPayment ? 'Recording…' : 'Record payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
