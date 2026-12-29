import { ReturnQuantityInput } from '@/components/orders/ReturnQuantityInput'
import { useSaveMark } from '@/hooks/useSaveMark'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Undo2, DownloadIcon, Receipt, Truck, MoreVertical, Printer, Loader2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { isServerFailure } from '@/lib/pageLoad'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod, type PaymentResponse, type ReturnExchangeResponse, type ReturnExchangeResolution, type RefundChoice, type ReturnItemRequest } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse, type CustomerBalanceResponse } from '../services/customerService'
import { driverService, type DriverResponse } from '../services/driverService'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/lib/utils'
import { downloadBlob } from '@/lib/download'
import { deliveryService, type DeliveryResponse } from '@/services/deliveryService'
import { useOrderPayments } from '@/hooks/useOrderPayments'
import { useOrderItemPhotos } from '@/hooks/useOrderItemPhotos'
import { itemName } from '@/components/orders/orderItem'
import ReturnMoneyBox from '@/components/orders/ReturnMoneyBox'
import { returnMoney } from '@/components/orders/returnMoney'
import UndoDiscountDialog from '@/components/orders/UndoDiscountDialog'
import { useOrderDiscounts } from '@/hooks/useOrderDiscounts'
import type { ExpenseResponse } from '@/services/expenseService'
import { DeliveryActionDialog } from '@/components/delivery/DeliveryActionDialog'

import BounceChequeDialog from '@/components/orders/BounceChequeDialog'
import OrderSheet from '@/components/orders/OrderSheet'
import OrderActionPanel from '@/components/orders/OrderActionPanel'
import OrderScene from '@/components/orders/scene/OrderScene'
import { momentOf } from '@/components/orders/scene/moments'
import { formatDate, formatDateTime, formatLkr } from '@/components/orders/format'
import RecordPaymentDialog from '@/components/orders/RecordPaymentDialog'
import GiveDiscountDialog from '@/components/orders/GiveDiscountDialog'
import OrderConfirmDialog, { type OrderConfirmState } from '@/components/orders/OrderConfirmDialog'
import { useOrderFeed, type OrderStatusChangedEvent } from '@/hooks/useOrderFeed'

const FULFILLMENT_STYLES: Record<OrderStatus, { label: string; color: string }> = {
  PENDING:      { label: 'Pending', color: 'border-amber-500/30 text-amber-700' },
  CONFIRMED:    { label: 'Confirmed', color: 'border-teal-500/30 text-teal-700' },
  PROCESSING:   { label: 'Processing', color: 'border-indigo-500/30 text-indigo-600' },
  SHIPPED:      { label: 'Shipped', color: 'border-blue-500/30 text-blue-600' },
  DELIVERED:    { label: 'Delivered', color: 'border-emerald-500/30 text-emerald-700' },
  CANCELLED:    { label: 'Cancelled', color: 'border-destructive/30 text-destructive' },
  RETURNED:     { label: 'Returned', color: 'border-gray-500/30 text-gray-600' },
  RETURN_EXCHANGE: { label: 'Return Exchange', color: 'border-amber-500/30 text-amber-700' },
  FAILED:       { label: 'Failed', color: 'border-destructive/30 text-destructive' },
}

/** What moves an order on, and the answer that confirms it. */
const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string; sure: string }>> = {
  PENDING: { to: 'CONFIRMED', label: 'Confirm order', sure: 'Yes, confirm' },
  CONFIRMED: { to: 'PROCESSING', label: 'Start processing', sure: 'Yes, start' },
  PROCESSING: { to: 'SHIPPED', label: 'Mark shipped', sure: 'Yes, ship it' },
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
  const [failedDelivery, setFailedDelivery] = useState<DeliveryResponse | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [orderConfirm, setOrderConfirm] = useState<OrderConfirmState | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const { mark: stepMark, track } = useSaveMark()
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)
  const [bouncing, setBouncing] = useState<PaymentResponse | null>(null)
  const [bounces, setBounces] = useState(0)
  const [undoing, setUndoing] = useState<ExpenseResponse | null>(null)
  const [customerBalance, setCustomerBalance] = useState<CustomerBalanceResponse | null>(null)
  // Agents may not see what a customer owes.
  const loadBalance = useCallback((customerId: string) => {
    if (isAdmin) customerService.getCustomerBalance(customerId).then(setCustomerBalance).catch(() => {})
  }, [isAdmin])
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

  // Payments and delivery details change too, not only the status.
  useLiveSignal<{ ids: string[] }>('/topic/order-changes', event => {
    if (!id || !event.ids.includes(id)) return
    orderService.getOrderById(id).then(updated => {
      setOrder(updated)
      if (updated.customerId) loadBalance(updated.customerId)
    }).catch(() => {})
  })

  useOrderFeed(useCallback((event: OrderStatusChangedEvent) => {
    setOrder(prev => {
      if (!prev || prev.id !== event.orderId) return prev;
      return { ...prev, status: event.newStatus as OrderStatus };
    });
  }, []));

  useEffect(() => {
    if (!id) return
    setLoading(true)
    orderService.getOrderById(id).then(orderData => {
      setOrder(orderData)
      if (orderData.agentId) {
        (isAdmin ? agentService.getAgentById(orderData.agentId) : agentService.getMe()).then(setOrderAgent).catch(() => {})
      }
      if (orderData.customerId) {
        customerService.getCustomerById(orderData.customerId).then(setOrderCustomer).catch(() => {})
        loadBalance(orderData.customerId)
      }
      // A request waiting for review leaves the order's own status unchanged, so always ask.
      setReturnExchange(null)
      if (['DELIVERED', 'RETURNED', 'RETURN_EXCHANGE'].includes(orderData.status)) {
        orderService.getReturnExchangeByOrder(orderData.id).then(setReturnExchange).catch(() => {})
      }
    }).catch((err: unknown) => {
      toast.error("Couldn't load order")
      if (isServerFailure(err)) return
      navigate('/orders', { replace: true })
    }).finally(() => setLoading(false))
  }, [id, navigate, isAdmin, loadBalance])

  // The order names the driver by their user id, which the driver lookup does not accept.
  const driverUserId = order?.deliveryAssignedToId
  useEffect(() => {
    if (!isAdmin || !driverUserId) return
    let cancelled = false
    driverService.getAllDrivers()
      .then(drivers => { if (!cancelled) setOrderDriver(drivers.find(d => d.userId === driverUserId) ?? null) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isAdmin, driverUserId])

  const deliveryFailed = order?.status === 'SHIPPED' && order.deliveryStatus === 'FAILED'
  useEffect(() => {
    if (!isAdmin || !id || !deliveryFailed) return
    let cancelled = false
    deliveryService.getDeliveryDetail(id).then(d => { if (!cancelled) setFailedDelivery(d) }).catch(() => {})
    return () => { cancelled = true }
  }, [isAdmin, id, deliveryFailed])

  const payments = useOrderPayments(order?.id, order?.paidAmount, bounces)
  const photos = useOrderItemPhotos(order?.items)
  const discounts = useOrderDiscounts(isAdmin ? order : null)

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: newStatus })
    setActionLoading('status')
    try {
      const updated = await track(orderService.updateOrderStatus(order.id, newStatus))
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
        loadBalance(order.customerId)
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
      toast.success(`LKR ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} recorded`)
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't record payment"))
    }
  }

  const handleUseAdvance = async (amount: number) => {
    if (!order) return
    try {
      const updated = await orderService.useAdvance(order.id, amount)
      setOrder(updated)
      setRecordPaymentOpen(false)
      if (order.customerId) {
        loadBalance(order.customerId)
      }
      toast.success(`LKR ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} applied from advance`)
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
        loadBalance(order.customerId)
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
      <div className="mx-auto w-full max-w-5xl space-y-3.5 p-6">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-96 w-full rounded-md" />
      </div>
    )
  }

  if (!order) return null

  const statusMeta = deliveryFailed ? { ...FULFILLMENT_STYLES.FAILED, label: 'Delivery failed' } : FULFILLMENT_STYLES[order.status]
  const failure = deliveryFailed && failedDelivery?.orderId === order.id ? failedDelivery : null
  const moment = momentOf(order)
  const driver = orderDriver?.userId === order.deliveryAssignedToId ? orderDriver : null
  const driverName = driver ? `${driver.firstName} ${driver.lastName}` : order.deliveryAssignedToName
  const address = orderCustomer?.id === order.customerId ? orderCustomer?.address : undefined
  // These mirror the server's rules, so the page never offers an action that will be refused.
  const returnPending = returnExchange?.orderId === order.id && returnExchange.status === 'PENDING_REVIEW'
  const canCancel = isAdmin && (['PENDING', 'CONFIRMED', 'PROCESSING', 'FAILED'].includes(order.status)
    // A shipped order can be cancelled once a failed delivery has been released for retry.
    || (order.status === 'SHIPPED' && order.deliveryStatus === 'PENDING' && (order.failedDeliveryAttempts ?? 0) > 0))
  const canReturn = isAdmin && order.status === 'DELIVERED' && !returnPending
  const canRequestReturnExchange = order.status === 'DELIVERED' && !returnPending && (isAdmin || currentUser?.role === 'AGENT')
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'
  const step = isAdmin ? NEXT_STEP[order.status] ?? null : null

  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_360px] grid-rows-[minmax(0,1fr)] print:block print:h-auto" data-print-page>
      <div className="flex min-h-0 flex-col bg-card print:block">
        {/* Outside the scrolling area, so these stay in reach on a long order. */}
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-6 py-3" data-print-hide>
          <Button size="icon-lg" variant="outline" onClick={() => navigate('/orders')} aria-label="Back to orders"><ChevronLeft /></Button>
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h2 className="type-title truncate text-foreground">{order.orderNumber}</h2>
              <Badge variant="outline" className={cn('text-xs font-semibold', statusMeta.color)} data-testid="order-status">{statusMeta.label}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Placed {formatDate(order.createdAt)} · {order.agentId ? 'Agent order' : 'Direct order'}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-9 gap-1.5 bg-card" onClick={() => window.print()}>
              <Printer size={14} /> Print
            </Button>
            <Button size="sm" variant="outline" className="h-9 gap-1.5 bg-card" onClick={handleDownloadInvoice}>
              <DownloadIcon size={14} /> Invoice
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button size="sm" variant="outline" className="h-9 w-9 p-0 bg-card" aria-label="More options">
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

        <div className="min-h-0 flex-1 overflow-y-auto pb-4 print:p-0">
          <div className="mx-auto max-w-5xl px-6 print:max-w-none print:p-0">
            {moment && (
              <OrderScene key={order.id} moment={moment} items={order.items} photos={photos}
                town={address?.city || address?.district || order.district || order.customerName || 'Customer'}
                detail={moment === 'delivered' ? order.deliveredAt && `Delivered ${formatDateTime(order.deliveredAt)}`
                  : moment === 'failed' ? failure?.deliveryFailureReason || 'Not delivered' : address?.street}
                trackTo={moment === 'driving' && driver ? `/tracking?driver=${driver.id}` : undefined} />
            )}
            <OrderSheet order={order} customer={orderCustomer} agent={orderAgent}
              driver={driver} tripTo={isAdmin && order.tripId ? `/trips/${order.tripId}` : undefined} payments={payments}
              onBounce={isAdmin ? setBouncing : undefined} photos={photos} />
          </div>
        </div>
      </div>

      <OrderActionPanel
        key={order.id}
        order={order}
        moment={moment}
        driver={driverName ? { name: driverName, phone: driver?.userPhone } : null}
        discounts={discounts}
        onUndoDiscount={setUndoing}
        failureReason={failure?.deliveryFailureReason}
        onRetryDelivery={failure ? () => setRetrying(true) : undefined}
        returnRequest={returnExchange?.orderId === order.id ? returnExchange : null}
        action={step}
        busy={!!actionLoading}
        mark={stepMark}
        onAction={() => step && handleStatusChange(step.to)}
        onCancel={canCancel ? () => setOrderConfirm({ action: 'cancel' }) : undefined}
        onReturn={canReturn ? () => setOrderConfirm({ action: 'return' }) : undefined}
        onApproveReturn={isAdmin ? () => { setReviewResolution('ADVANCE'); setReviewMode('approve') } : undefined}
        onRejectReturn={isAdmin ? () => setReviewMode('reject') : undefined}
        advanceBalance={customerBalance?.advanceBalance ?? 0}
        onUseAdvance={isAdmin ? handleUseAdvance : undefined}
        onRecordPayment={canRecordPayment ? () => setRecordPaymentOpen(true) : undefined}
        onGiveDiscount={canRecordPayment ? () => setDiscountOpen(true) : undefined}
        onDownloadReceipt={handleDownloadReceipt}
      />

      <GiveDiscountDialog open={discountOpen} onOpenChange={setDiscountOpen} order={order}
        onGiven={updated => { setOrder(updated); setDiscountOpen(false) }} />
      {undoing && <UndoDiscountDialog discount={undoing} onClose={() => setUndoing(null)} onUndone={updated => { setOrder(updated); setUndoing(null) }} />}

      {bouncing && (
        <BounceChequeDialog order={order} payment={bouncing} onClose={() => setBouncing(null)}
          onBounced={updated => { setOrder(updated); setBounces(n => n + 1); setBouncing(null) }} />
      )}

      {retrying && failure && (
        <DeliveryActionDialog action={{ delivery: failure, to: 'PENDING' }} onClose={() => setRetrying(false)}
          onDone={() => {
            setRetrying(false)
            orderService.getOrderById(order.id).then(setOrder).catch(() => {})
          }} />
      )}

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
        onOpenChange={(open) => { if (!open) setOrderConfirm(null) }}
        onConfirm={handleConfirmAction}
        order={order}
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
                      <p className="text-sm font-medium truncate">{itemName(item)}</p>
                      <p className="text-xs text-muted-foreground">{item.productItemCode && `${item.productItemCode} · `}{item.returnableQuantity} available · LKR {item.unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    </div>
                    {sel?.selected && (
                      <div className="flex items-center gap-1">
                        <Label htmlFor={`exchange-qty-${item.id}`} className="text-xs text-muted-foreground">Qty:</Label>
                        <ReturnQuantityInput id={`exchange-qty-${item.id}`} value={sel.quantity} max={item.returnableQuantity}
                          onChange={quantity => setReturnExchangeItems(prev => ({ ...prev, [item.id]: { ...prev[item.id], quantity } }))} />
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
              {!returnExchange ? '' : reviewMode === 'reject' ? 'Nothing changes on the order or the customer’s balance.' : 'To give back less, reject and ask for a new request.'}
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
                    <span className="text-sm font-medium tabular-nums">LKR {item.subtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                ))}
              </div>
            )}
            {reviewMode === 'approve' && returnExchange && <ReturnMoneyBox order={order} goods={returnExchange.requestedAmount} />}
            {reviewMode === 'approve' && returnExchange && returnMoney(order, returnExchange.requestedAmount).giveBack > 0 && (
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
