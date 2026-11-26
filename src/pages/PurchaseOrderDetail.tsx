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
  PARTIALLY_RECEIVED: [{ status: 'CANCELLED', label: 'Cancel' }],
  RECEIVED: [{ status: 'RETURNED', label: 'Return All' }],
  RETURNED: [],
  CANCELLED: [],
}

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
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-32 mt-1" /></div>
        </div>
        <div className="flex-1 space-y-4"><Skeleton className="h-32 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!order) return null

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 mb-4 shrink-0">
        <Button variant="ghost" size="icon" className="size-8" onClick={() => navigate('/purchase-orders')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-foreground font-mono truncate">{order.poNumber}</h1>
            <Badge variant={STATUS_VARIANTS[order.status]} className="text-[10px] px-2 py-0.5 shrink-0">{order.status}</Badge>
            {(order.status === 'DRAFT' || order.status === 'PENDING') && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1 ml-auto"
                onClick={() => navigate('/purchase-orders/new', { state: { purchaseOrder: order } })}
              >
                <Pencil className="h-3 w-3" /> Edit
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{order.supplierName}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <div className="space-y-4 pb-4">
          {/* Info & Actions */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><span className="text-muted-foreground">Supplier:</span> <span className="font-medium ml-1">{order.supplierName}</span></div>
              <div><span className="text-muted-foreground">Created by:</span> <span className="font-medium ml-1">{order.createdByName}</span></div>
              <div><span className="text-muted-foreground">Created at:</span> <span className="font-medium ml-1">{new Date(order.createdAt).toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Updated at:</span> <span className="font-medium ml-1">{new Date(order.updatedAt).toLocaleString()}</span></div>
            </div>
            {order.notes && (
              <p className="text-sm text-muted-foreground mt-3 pt-3 border-t border-border/50">
                <span className="text-muted-foreground/70">Notes:</span> {order.notes}
              </p>
            )}
            {(order.status === 'APPROVED' || order.status === 'PARTIALLY_RECEIVED') && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-border/50 flex-wrap">
                <Button
                  size="sm"
                  className="rounded-lg gap-1"
                  onClick={openReceiveDialog}
                >
                  <BoxIcon className="h-3.5 w-3.5" /> Receive Items
                </Button>
                {order.status === 'PARTIALLY_RECEIVED' && (
                  <Button size="sm" variant="outline" className="rounded-lg" data-testid="close-short-button"
                    onClick={() => { setCloseShortReason(''); setCloseShortOpen(true) }}>
                    Close short
                  </Button>
                )}
              </div>
            )}
            {order.status === 'RECEIVED' && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-border/50 flex-wrap">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg gap-1"
                  onClick={openReturnDialog}
                >
                  <ReplyIcon className="h-3.5 w-3.5" /> Return Items
                </Button>
              </div>
            )}
            {NEXT_TRANSITIONS[order.status].length > 0 && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-border/50 flex-wrap">
                {NEXT_TRANSITIONS[order.status].map(action => (
                  <Button
                    key={action.status}
                    size="sm"
                    variant={action.status === 'CANCELLED' ? 'destructive' : 'default'}
                    className="rounded-lg"
                    onClick={() => handleTransition(action.status)}
                    disabled={transitioning === action.status}
                  >
                    {transitioning === action.status ? 'Processing...' : action.label}
                  </Button>
                ))}
              </div>
            )}
          </section>

          {/* Payment */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <DollarSignIcon className="h-4 w-4 text-muted-foreground" />
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment</h4>
              </div>
              {order.paymentStatus && (order.paymentStatus === 'UNPAID' || order.paymentStatus === 'PARTIALLY_PAID') && (
                <Button variant="default" size="sm" className="h-7 text-xs gap-1" onClick={openPaymentDialog}>
                  <DollarSignIcon className="h-3 w-3" /> Record Payment
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <span className="text-muted-foreground">Status:</span>
                <span className="ml-1">
                  {order.paymentStatus ? (
                    <Badge variant={PAYMENT_STATUS_VARIANTS[order.paymentStatus]} className="text-[10px] px-2 py-0.5">
                      {order.paymentStatus === 'PARTIALLY_PAID' ? 'Partially Paid' : order.paymentStatus.charAt(0) + order.paymentStatus.slice(1).toLowerCase()}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Method:</span>
                <span className="font-medium ml-1">
                  {order.paymentMethod
                    ? order.paymentMethod === 'BANK_TRANSFER' ? 'Bank Transfer'
                      : order.paymentMethod === 'CARD_PAYMENT' ? 'Card Payment'
                      : order.paymentMethod.charAt(0) + order.paymentMethod.slice(1).toLowerCase()
                    : '—'}
                </span>
              </div>
              <div><span className="text-muted-foreground">Paid Amount:</span> <span className="font-medium ml-1">{totalFormatted(order.paidAmount)}</span></div>
              <div><span className="text-muted-foreground">Outstanding:</span> <span className={`font-medium ml-1 ${(order.outstandingBalance ?? 0) > 0 ? 'text-destructive' : ''}`}>{totalFormatted(order.outstandingBalance)}</span></div>
              {order.paidAt && (
                <div className="col-span-2"><span className="text-muted-foreground">Paid at:</span> <span className="font-medium ml-1">{new Date(order.paidAt).toLocaleString()}</span></div>
              )}
            </div>
          </section>

          {/* Items */}
          <section className="bg-card border border-border rounded-lg p-5">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Items</h4>
            <div className="border border-border/50 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/30 text-xs text-muted-foreground">
                    <th className="text-left px-3 py-2 font-medium">Product</th>
                    <th className="text-right px-3 py-2 font-medium w-14">Qty</th>
                    <th className="text-right px-3 py-2 font-medium w-14">Received</th>
                    <th className="text-right px-3 py-2 font-medium w-12">Rtn</th>
                    <th className="text-right px-3 py-2 font-medium w-28">Unit Cost</th>
                    <th className="text-right px-3 py-2 font-medium w-28">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map(item => (
                    <tr key={item.id} className="border-b border-border/50 last:border-0">
                      <td className="px-3 py-2">
                        <span className="font-medium">{item.productName}</span>
                        <span className="text-muted-foreground ml-1">({item.productItemCode})</span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{item.quantity}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                        {item.receivedQuantity != null ? item.receivedQuantity : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                        {item.returnedQuantity != null ? item.returnedQuantity : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{totalFormatted(item.unitPrice)}</td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium">{totalFormatted(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border/50 bg-muted/20">
                    <td colSpan={5} className="px-3 py-2 text-right font-medium text-sm">Total</td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold">{totalFormatted(order.totalAmount)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Attachments */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Attachments</h4>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1 relative"
                disabled={uploadingFile}
              >
                <input
                  type="file"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={handleUploadAttachment}
                  disabled={uploadingFile}
                />
                {uploadingFile ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <UploadIcon className="h-3 w-3" />
                )}
                Upload
              </Button>
            </div>
            {order.attachments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No attachments</p>
            ) : (
              <div className="space-y-1">
                {order.attachments.map(att => (
                  <div key={att.id} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <a
                        href={att.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-foreground hover:text-primary truncate flex items-center gap-1.5"
                      >
                        <span className="truncate">{att.fileName}</span>
                        <ExternalLinkIcon className="h-3 w-3 shrink-0 text-muted-foreground" />
                      </a>
                      {att.fileSize != null && (
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          ({(att.fileSize / 1024).toFixed(1)} KB)
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        by {att.uploadedByName}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="size-6 rounded-lg text-muted-foreground hover:text-destructive shrink-0 ml-2"
                      onClick={() => handleDeleteAttachment(att.id)}
                      disabled={deletingAttachment === att.id}
                    >
                      {deletingAttachment === att.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2Icon className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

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
                    <p className="text-[10px] text-muted-foreground">Ordered: {item.quantity} | Received: {received} | Remaining: {remaining}</p>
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
                      <Label className="text-[10px] text-muted-foreground">Batch no.</Label>
                      <Input className="h-8 text-xs" value={lot.lotNumber} onChange={e => setLot({ lotNumber: e.target.value })} placeholder="Optional" />
                    </div>
                    <div>
                      <Label className="text-[10px] text-muted-foreground">Expiry date</Label>
                      <Input type="date" className="h-8 text-xs" value={lot.expiryDate} onChange={e => setLot({ expiryDate: e.target.value })} />
                    </div>
                    <div>
                      <Label className="text-[10px] text-muted-foreground">Made on</Label>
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
                    <p className="text-[10px] text-muted-foreground">Received: {received} | Returned: {returned} | Available: {available}</p>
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
