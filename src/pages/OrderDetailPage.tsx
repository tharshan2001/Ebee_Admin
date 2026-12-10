import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronRightIcon, XCircle, Undo2, DownloadIcon, Receipt, Truck, MoreVertical, Printer, Loader2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod, type ReturnExchangeResponse, type ReturnExchangeResolution, type RefundChoice, type ReturnItemRequest } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse, type CustomerBalanceResponse } from '../services/customerService'
import { driverService, type DriverResponse } from '../services/driverService'
import { productService, type ProductResponse } from '../services/productService'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuthStore } from '@/stores/authStore'
import { downloadBlob } from '@/lib/download'
import { cn } from '@/lib/utils'

import OrderProgressCard from '@/components/orders/OrderProgressCard'
import OrderItemsCard from '@/components/orders/OrderItemsCard'
import OrderPaymentsCard from '@/components/orders/OrderPaymentsCard'
import OrderMoneyCard from '@/components/orders/OrderMoneyCard'
import OrderPeopleCard from '@/components/orders/OrderPeopleCard'
import { formatDate, formatLkr } from '@/components/orders/format'
import RecordPaymentDialog from '@/components/orders/RecordPaymentDialog'
import OrderConfirmDialog, { type OrderConfirmState } from '@/components/orders/OrderConfirmDialog'
import { useOrderFeed, type OrderStatusChangedEvent } from '@/hooks/useOrderFeed'

const FULFILLMENT_STYLES: Record<OrderStatus, { label: string; color: string }> = {
  PENDING:      { label: 'Pending', color: 'border-amber-500/30 text-amber-600' },
  CONFIRMED:    { label: 'Confirmed', color: 'border-teal-500/30 text-teal-600' },
  PROCESSING:   { label: 'Processing', color: 'border-indigo-500/30 text-indigo-600' },
  SHIPPED:      { label: 'Shipped', color: 'border-blue-500/30 text-blue-600' },
  DELIVERED:    { label: 'Delivered', color: 'border-emerald-500/30 text-emerald-600' },
  CANCELLED:    { label: 'Cancelled', color: 'border-destructive/30 text-destructive' },
  RETURNED:     { label: 'Returned', color: 'border-gray-500/30 text-gray-600' },
  RETURN_EXCHANGE: { label: 'Return Exchange', color: 'border-amber-500/30 text-amber-600' },
  FAILED:       { label: 'Failed', color: 'border-destructive/30 text-destructive' },
}

const errorMessage = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback

export default function OrderDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const currentUser = useAuthStore(s => s.user)
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN'

  const [order, setOrder] = useState<OrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [orderAgent, setOrderAgent] = useState<AgentResponse | null>(null)
  const [orderCustomer, setOrderCustomer] = useState<CustomerResponse | null>(null)
  const [orderDriver, setOrderDriver] = useState<DriverResponse | null>(null)
  const [productsById, setProductsById] = useState<Record<string, ProductResponse>>({})
  const [orderConfirm, setOrderConfirm] = useState<OrderConfirmState | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)
  const [customerBalance, setCustomerBalance] = useState<CustomerBalanceResponse | null>(null)
  const [returnExchangeDialogOpen, setReturnExchangeDialogOpen] = useState(false)
  // Which of the two answers to a return request the admin is giving, if any.
  const [reviewMode, setReviewMode] = useState<'approve' | 'reject' | null>(null)
  const [returnExchange, setReturnExchange] = useState<ReturnExchangeResponse | null>(null)
  const [returnExchangeReason, setReturnExchangeReason] = useState('')
  const [returnExchangeItems, setReturnExchangeItems] = useState<Record<string, { selected: boolean; quantity: number }>>({})
  const [returnExchangeInitiating, setReturnExchangeInitiating] = useState(false)
  const [reviewResolution, setReviewResolution] = useState<ReturnExchangeResolution>('ADVANCE')
  const [reviewNotes, setReviewNotes] = useState('')
  const [reviewing, setReviewing] = useState(false)

  useOrderFeed(useCallback((event: OrderStatusChangedEvent) => {
    setOrder(prev => {
      if (!prev || prev.id !== event.orderId) return prev;
      return { ...prev, status: event.newStatus as OrderStatus };
    });
  }, []));

  useEffect(() => {
    if (!id) return
    setLoading(true)
    Promise.all([
      orderService.getOrderById(id),
      productService.getAllProducts().catch(() => [] as ProductResponse[]),
    ]).then(([orderData, allProducts]) => {
      setOrder(orderData)
      const byId: Record<string, ProductResponse> = {}
      allProducts.forEach(p => { byId[p.id] = p })
      setProductsById(byId)

      if (orderData.agentId) {
        agentService.getAgentById(orderData.agentId).then(setOrderAgent).catch(() => {})
      }
      if (orderData.customerId) {
        customerService.getCustomerById(orderData.customerId).then(setOrderCustomer).catch(() => {})
        customerService.getCustomerBalance(orderData.customerId).then(setCustomerBalance).catch(() => {})
      }
      if (orderData.deliveryAssignedToId) {
        driverService.getDriverById(orderData.deliveryAssignedToId).then(setOrderDriver).catch(() => {})
      }
      // A request waiting for review leaves the order's own status unchanged, so always ask.
      setReturnExchange(null)
      if (['DELIVERED', 'RETURNED', 'RETURN_EXCHANGE'].includes(orderData.status)) {
        orderService.getReturnExchangeByOrder(orderData.id).then(setReturnExchange).catch(() => {})
      }
    }).catch(() => {
      toast.error("Couldn't load order")
      navigate('/orders', { replace: true })
    }).finally(() => setLoading(false))
  }, [id, navigate])

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: newStatus })
    setActionLoading('status')
    try {
      const updated = await orderService.updateOrderStatus(order.id, newStatus)
      setOrder(updated)
      toast.success(`${updated.orderNumber} is now ${FULFILLMENT_STYLES[newStatus].label.toLowerCase()}`)
    } catch (e) {
      setOrder(prevOrder)
      toast.error(errorMessage(e, "Couldn't update status"))
    } finally {
      setActionLoading(null)
    }
  }

  const handleCancelOrder = async (refundChoice: RefundChoice) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: 'CANCELLED' })
    setActionLoading('cancel')
    try {
      const updated = await orderService.cancelOrder(order.id, refundChoice)
      setOrder(updated)
      toast.success(`${updated.orderNumber} cancelled`)
    } catch (e) {
      setOrder(prevOrder)
      toast.error(errorMessage(e, "Couldn't cancel order"))
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleReturnOrder = async (refundChoice: RefundChoice, notes?: string, returnItems?: ReturnItemRequest[]) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: 'RETURNED' })
    setActionLoading('return')
    try {
      const updated = await orderService.returnOrder(order.id, { items: returnItems ?? null, refundChoice, notes })
      setOrder(updated)
      if (order.customerId) {
        customerService.getCustomerBalance(order.customerId).then(setCustomerBalance).catch(() => {})
      }
      toast.success(`${updated.orderNumber} returned`)
    } catch (e) {
      setOrder(prevOrder)
      toast.error(errorMessage(e, "Couldn't return order"))
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleRecordPayment = async (amount: number, method: PaymentMethod, chequeNumber?: string, proofFileUrl?: string, accountId?: string) => {
    if (!order) return
    try {
      const updated = await orderService.recordPayment(order.id, { amount, paymentMethod: method, chequeNumber, proofFileUrl, accountId })
      setOrder(updated)
      setRecordPaymentOpen(false)
      toast.success(`LKR ${amount.toLocaleString()} recorded`)
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't record payment"))
    }
  }

  const handleUseAdvance = async (amount: number) => {
    if (!order) return
    try {
      const updated = await orderService.useAdvance(order.id, amount)
      setOrder(updated)
      if (order.customerId) {
        customerService.getCustomerBalance(order.customerId).then(setCustomerBalance).catch(() => {})
      }
      toast.success(`LKR ${amount.toLocaleString()} applied from advance`)
    } catch (e: unknown) {
      toast.error(errorMessage(e, "Couldn't use advance"))
    }
  }

  const handleInitiateReturnExchange = async () => {
    if (!order || !returnExchangeReason.trim()) return
    const items: ReturnItemRequest[] = []
    Object.entries(returnExchangeItems).forEach(([id, { selected, quantity }]) => {
      if (selected) items.push({ orderItemId: id, quantity })
    })
    if (items.length === 0) {
      toast.error('Select at least one item')
      return
    }
    setReturnExchangeInitiating(true)
    try {
      const result = await orderService.initiateReturnExchange(order.id, items, returnExchangeReason.trim())
      setReturnExchange(result)
      setReturnExchangeDialogOpen(false)
      setReturnExchangeReason('')
      setReturnExchangeItems({})
      toast.success('Return request sent for review')
    } catch (e: unknown) {
      toast.error(errorMessage(e, "Couldn't initiate return exchange"))
    } finally {
      setReturnExchangeInitiating(false)
    }
  }

  const handleReviewReturnExchange = async (resolution: ReturnExchangeResolution | 'REJECTED') => {
    if (!returnExchange || !order) return
    setReviewing(true)
    try {
      const result = await orderService.reviewReturnExchange(returnExchange.id, returnExchange.requestedAmount, resolution, reviewNotes || undefined)
      setReturnExchange(result)
      setReviewMode(null)
      setReviewNotes('')
      toast.success(`Return request ${result.status === 'APPROVED' ? 'approved' : 'rejected'}`)
      // Approving changes the order's items, total and balance.
      orderService.getOrderById(order.id).then(setOrder).catch(() => {})
      if (order.customerId) {
        customerService.getCustomerBalance(order.customerId).then(setCustomerBalance).catch(() => {})
      }
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't review the return request"))
    } finally {
      setReviewing(false)
    }
  }

  const handleConfirmAction = async (state: OrderConfirmState) => {
    if (state.action === 'cancel') {
      await handleCancelOrder(state.refundChoice ?? 'REFUND')
    } else if (state.action === 'return') {
      await handleReturnOrder(state.refundChoice ?? 'REFUND', state.notes, state.returnItems)
    } else if (state.action === 'status' && state.status) {
      await handleStatusChange(state.status as OrderStatus)
    }
    setOrderConfirm(null)
  }

  const handleDownloadInvoice = () => {
    if (!order) return
    orderService.downloadInvoice(order.id).then(blob => downloadBlob(blob, `invoice-${order.orderNumber}.pdf`)).catch(() => toast.error("Couldn't download invoice"))
  }
  const handleDownloadReceipt = () => {
    if (!order) return
    orderService.downloadReceipt(order.id).then(blob => downloadBlob(blob, `receipt-${order.orderNumber}.pdf`)).catch(() => toast.error("Couldn't download receipt"))
  }
  const handleDownloadShippingLabel = () => {
    if (!order) return
    orderService.downloadShippingLabel(order.id).then(blob => downloadBlob(blob, `label-${order.orderNumber}.pdf`)).catch(() => toast.error("Couldn't download label"))
  }

  if (loading) {
    return (
      <div className="space-y-3.5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-3.5"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>
      </div>
    )
  }

  if (!order) return null

  const statusMeta = FULFILLMENT_STYLES[order.status]
  const canConfirm = order.status === 'PENDING'
  const canProcess = order.status === 'CONFIRMED'
  const canShip = order.status === 'PROCESSING'
  // These mirror the server's rules, so the page never offers an action that will be refused.
  const returnPending = returnExchange?.orderId === order.id && returnExchange.status === 'PENDING_REVIEW'
  const canCancel = isAdmin && (['PENDING', 'CONFIRMED', 'PROCESSING', 'FAILED'].includes(order.status)
    // A shipped order can be cancelled once a failed delivery has been released for retry.
    || (order.status === 'SHIPPED' && order.deliveryStatus === 'PENDING' && (order.failedDeliveryAttempts ?? 0) > 0))
  const canReturn = isAdmin && order.status === 'DELIVERED' && !returnPending
  const canRequestReturnExchange = order.status === 'DELIVERED' && !returnPending && (isAdmin || currentUser?.role === 'AGENT')
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'
  const primaryAction = !isAdmin ? null : canConfirm ? 'CONFIRMED' : canProcess ? 'PROCESSING' : canShip ? 'SHIPPED' : null
  const primaryActionLabel = !primaryAction ? null : canConfirm ? 'Confirm order' : canProcess ? 'Start processing' : 'Mark shipped'

  return (
    <div className="h-full overflow-y-auto" data-print-page>
      <div className="mx-auto max-w-7xl space-y-3.5 pb-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/orders')} className="flex items-center justify-center size-9 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0" aria-label="Back to orders" data-print-hide>
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-foreground truncate">{order.orderNumber}</h1>
            <p className="text-xs text-muted-foreground">Placed {formatDate(order.createdAt)} · {order.agentId ? 'Agent order' : 'Direct order'}</p>
          </div>
          <Badge variant="outline" className={cn('text-xs font-semibold', statusMeta.color)}>{statusMeta.label}</Badge>
          <div className="ml-auto flex items-center gap-2" data-print-hide>
            <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => window.print()}>
              <Printer size={14} /> Print
            </Button>
            <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={handleDownloadInvoice}>
              <DownloadIcon size={14} /> Invoice
            </Button>
            {canReturn && (
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => setOrderConfirm({ action: 'return' })}>
                <Undo2 size={14} /> Return items
              </Button>
            )}
            {canCancel && (
              <Button size="sm" variant="outline" className="h-9 gap-1.5 text-destructive hover:text-destructive" onClick={() => setOrderConfirm({ action: 'cancel' })}>
                <XCircle size={14} /> Cancel order
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button size="sm" variant="ghost" className="h-9 w-9 p-0" aria-label="More options">
                    <MoreVertical size={14} />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="min-w-52">
                {canRequestReturnExchange && (
                  <DropdownMenuItem onClick={() => {
                    const initial: Record<string, { selected: boolean; quantity: number }> = {}
                    order.items.forEach(item => {
                      if (item.returnableQuantity > 0) {
                        initial[item.id] = { selected: true, quantity: item.returnableQuantity }
                      }
                    })
                    setReturnExchangeItems(initial)
                    setReturnExchangeDialogOpen(true)
                  }}>
                    <Undo2 className="size-3.5" /> Request return exchange
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleDownloadReceipt}>
                  <Receipt className="size-3.5" /> Receipt
                </DropdownMenuItem>
                {['SHIPPED', 'DELIVERED'].includes(order.status) && (
                  <DropdownMenuItem onClick={handleDownloadShippingLabel}>
                    <Truck className="size-3.5" /> Shipping label
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {returnExchange?.orderId === order.id && (
          <div
            className={cn('flex items-center justify-between gap-4 rounded-xl border px-4 py-3', returnPending ? 'border-amber-500/40 bg-amber-500/10' : 'border-border bg-muted/50')}
            data-testid="return-request"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground tabular-nums">
                {returnPending ? 'Return request waiting' : `Return request ${returnExchange.status.toLowerCase()}`}: {formatLkr(returnExchange.requestedAmount)}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {returnExchange.items.map(i => `${i.quantity} × ${i.productName}`).join(', ')} · “{returnExchange.reason}”
              </p>
            </div>
            {returnPending && isAdmin && (
              <div className="flex gap-2 shrink-0" data-print-hide>
                <Button size="sm" variant="outline" className="h-9 text-destructive hover:text-destructive" onClick={() => setReviewMode('reject')}>
                  Reject
                </Button>
                <Button size="sm" className="h-9" onClick={() => { setReviewResolution('ADVANCE'); setReviewMode('approve') }}>
                  Approve return
                </Button>
              </div>
            )}
          </div>
        )}

        <OrderProgressCard
          order={order}
          actionLabel={primaryActionLabel}
          onAction={() => primaryAction && setOrderConfirm({ action: 'status', status: primaryAction })}
          busy={!!actionLoading}
        />

        <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-3.5">
          <div className="space-y-3.5">
            <OrderItemsCard order={order} productsById={productsById} />
            <OrderPaymentsCard order={order} />
          </div>
          <div className="space-y-3.5">
            <OrderMoneyCard
              order={order}
              advanceBalance={customerBalance?.advanceBalance ?? 0}
              onUseAdvance={isAdmin ? handleUseAdvance : undefined}
              onRecordPayment={canRecordPayment ? () => setRecordPaymentOpen(true) : undefined}
              primary={!primaryAction && !returnPending}
            />
            <OrderPeopleCard order={order} customer={orderCustomer} agent={orderAgent} driver={orderDriver} />
          </div>
        </div>
      </div>

      {/* Record Payment Dialog */}
      {order && (
        <RecordPaymentDialog
          open={recordPaymentOpen}
          onOpenChange={setRecordPaymentOpen}
          order={order}
          customerAdvanceBalance={customerBalance?.advanceBalance ?? 0}
          onRecordPayment={handleRecordPayment}
          onUseAdvance={handleUseAdvance}
        />
      )}

      {/* Confirmation dialog */}
      <OrderConfirmDialog
        state={orderConfirm}
        paidAmount={order.paidAmount}
        onOpenChange={(open) => { if (!open) setOrderConfirm(null) }}
        onConfirm={handleConfirmAction}
        items={order.items}
      />

      {/* Request Return Exchange Dialog */}
      <Dialog open={returnExchangeDialogOpen} onOpenChange={setReturnExchangeDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Request return exchange</DialogTitle>
            <DialogDescription>
              Select items to return and provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-80 overflow-y-auto">
            <div className="space-y-2">
              <Label className="text-xs font-medium">Items</Label>
              {order.items.filter(i => i.returnableQuantity > 0).map(item => {
                const sel = returnExchangeItems[item.id]
                return (
                  <div key={item.id} className="flex items-center gap-3 py-1.5 border-b border-border/40 last:border-0">
                    <Checkbox
                      checked={sel?.selected ?? false}
                      onCheckedChange={() => setReturnExchangeItems(prev => ({
                        ...prev,
                        [item.id]: { ...prev[item.id], selected: !prev[item.id]?.selected }
                      }))}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">{item.productItemCode} · {item.returnableQuantity} available · LKR {item.unitPrice.toLocaleString()}</p>
                    </div>
                    {sel?.selected && (
                      <div className="flex items-center gap-1">
                        <Label className="text-xs text-muted-foreground">Qty:</Label>
                        <Input step="any"
                          type="number"
                          min={1}
                          max={item.returnableQuantity}
                          value={sel.quantity}
                          onChange={e => setReturnExchangeItems(prev => ({
                            ...prev,
                            [item.id]: { ...prev[item.id], quantity: Math.max(1, Math.min(parseFloat(e.target.value) || 1, item.returnableQuantity)) }
                          }))}
                          className="w-16 h-7 text-xs"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
              {order.items.filter(i => i.returnableQuantity > 0).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-3">No items available for return.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="return-reason">Reason</Label>
              <Textarea
                id="return-reason"
                value={returnExchangeReason}
                onChange={e => setReturnExchangeReason(e.target.value)}
                placeholder="Explain why you need to return/exchange..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnExchangeDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleInitiateReturnExchange} disabled={returnExchangeInitiating || !returnExchangeReason.trim() || Object.values(returnExchangeItems).every(v => !v.selected)}>
              {returnExchangeInitiating && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return Exchange Review Dialog (Admin only) */}
      <Dialog open={reviewMode !== null} onOpenChange={open => { if (!open) setReviewMode(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{reviewMode === 'reject' ? 'Reject return request' : 'Approve return'}</DialogTitle>
            <DialogDescription>
              {!returnExchange ? '' : reviewMode === 'reject' ? 'Nothing changes on the order or the customer’s balance.' : `Approving gives the customer back ${formatLkr(returnExchange.requestedAmount)}. To refund less, reject and ask for a new request.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-80 overflow-y-auto">
            <div className="rounded-lg border p-3 space-y-1">
              <p className="text-sm font-medium">Reason:</p>
              <p className="text-sm text-muted-foreground">{returnExchange?.reason}</p>
            </div>
            {returnExchange?.items && returnExchange.items.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs font-medium">Items being returned</Label>
                {returnExchange.items.map(item => (
                  <div key={item.id} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                    <div>
                      <p className="text-sm">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">{item.productItemCode} · qty {item.quantity}</p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">LKR {item.subtotal.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
            {reviewMode === 'approve' && (
              <div className="space-y-2">
                <Label htmlFor="review-resolution">Resolution</Label>
                <Select value={reviewResolution} onValueChange={v => setReviewResolution(v as ReturnExchangeResolution)}>
                  <SelectTrigger id="review-resolution">
                    <SelectValue>{reviewResolution === 'CASH' ? 'Pay cash' : reviewResolution === 'BANK_TRANSFER' ? 'Bank transfer' : 'Add to customer advance'}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADVANCE">Add to Customer Advance</SelectItem>
                    <SelectItem value="CASH">Pay Cash</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="review-notes">Notes (Optional)</Label>
              <Textarea
                id="review-notes"
                value={reviewNotes}
                onChange={e => setReviewNotes(e.target.value)}
                placeholder="Admin remarks..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewMode(null)}>Cancel</Button>
            {reviewMode === 'reject' ? (
              <Button variant="destructive" onClick={() => handleReviewReturnExchange('REJECTED')} disabled={reviewing}>
                {reviewing && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                Reject request
              </Button>
            ) : (
              <Button onClick={() => handleReviewReturnExchange(reviewResolution)} disabled={reviewing}>
                {reviewing && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                Approve return
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
