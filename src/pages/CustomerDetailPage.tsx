import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Pencil, MapPin, Phone, Mail, ShoppingBag, History, Loader2, BookOpen, ChevronRightIcon, AlertTriangle, PiggyBank, CheckCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { customerService, type CustomerResponse, type CustomerBalanceResponse, type AdvanceTransactionResponse, type LedgerEntry } from '../services'
import { orderService, type OrderResponse } from '../services/orderService'

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })
const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
const DATETIME_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const currency = (n: number) => CURRENCY_FORMATTER.format(n)
const formatDate = (d: string | Date) => DATE_FORMATTER.format(new Date(d))
const formatDateTime = (d: string | Date) => DATETIME_FORMATTER.format(new Date(d))

export default function CustomerDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [customer, setCustomer] = useState<CustomerResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [balance, setBalance] = useState<CustomerBalanceResponse | null>(null)
  const [advanceHistory, setAdvanceHistory] = useState<AdvanceTransactionResponse[]>([])
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([])
  const [showAdjust, setShowAdjust] = useState(false)
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustDescription, setAdjustDescription] = useState('')
  const [adjusting, setAdjusting] = useState(false)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersPage, setOrdersPage] = useState(0)
  const [ordersTotalPages, setOrdersTotalPages] = useState(1)
  const [ordersTotalElements, setOrdersTotalElements] = useState(0)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    customerService.getCustomerById(id)
      .then(setCustomer)
      .catch(() => {
        toast.error("Couldn't load customer")
        navigate('/customers', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  useEffect(() => {
    if (!id) return
    setOrdersLoading(true)
    
    Promise.all([
      customerService.getCustomerBalance(id),
      customerService.getAdvanceHistory(id),
      customerService.getCustomerLedger(id),
      orderService.getCustomerOrdersPaginated(id, { page: ordersPage, size: 5, sort: 'createdAt,desc' })
    ])
      .then(([bal, hist, ledger, ordersRes]) => {
        setBalance(bal)
        setAdvanceHistory(hist.content)
        setLedgerEntries(ledger.content)
        setOrders(ordersRes.content)
        setOrdersTotalPages(ordersRes.totalPages)
        setOrdersTotalElements(ordersRes.totalElements)
      })
      .catch(() => toast.error("Couldn't load customer data"))
      .finally(() => setOrdersLoading(false))
  }, [id, ordersPage])

  const handleAdjustAdvance = async () => {
    if (!id || !adjustAmount || !adjustDescription.trim()) return
    const amount = parseFloat(adjustAmount)
    if (isNaN(amount) || amount === 0) {
      toast.error('Enter a valid amount')
      return
    }
    setAdjusting(true)
    try {
      await customerService.adjustAdvance(id, amount, adjustDescription.trim())
      toast.success('Advance balance adjusted')
      setShowAdjust(false)
      setAdjustAmount('')
      setAdjustDescription('')
      const [bal, hist] = await Promise.all([
        customerService.getCustomerBalance(id),
        customerService.getAdvanceHistory(id),
      ])
      setBalance(bal)
      setAdvanceHistory(hist.content)
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't adjust advance")
    } finally {
      setAdjusting(false)
    }
  }

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-2 shrink-0">
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex-1 space-y-2"><Skeleton className="h-24 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!customer) return null

  const addr = customer.address
  const outstandingBalance = customer.outstandingBalance
  const advanceBalance = balance?.advanceBalance ?? 0
  const hasDues = outstandingBalance > 0
  const creditUsage = customer.creditLimit > 0 ? (outstandingBalance / customer.creditLimit) * 100 : 0

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/customers')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to customers">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">{customer.firstName} {customer.lastName}</h1>
            <p className="text-xs font-medium"><span className="text-muted-foreground">Customer Code: </span><span className="text-foreground">{customer.customerCode}</span></p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/customers?mode=edit&customerId=${customer.id}`)}>
            <Pencil size={14} /> Edit
          </Button>
          <Button size="sm" className="h-8 gap-1.5 rounded-md">
            <BookOpen size={14} /> Generate Book
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-5 overflow-hidden">
        {/* Key Metrics - Single row card like ProductDetailPage */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-card border border-border rounded-xl p-4 shrink-0">
          <div className={cn('flex flex-col border-r border-border pr-2', !hasDues && 'border-r-border')}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Outstanding</span>
              {hasDues && <AlertTriangle size={12} className="text-destructive" />}
            </div>
            <span className={cn('text-lg font-semibold font-mono tabular-nums', hasDues ? 'text-destructive' : 'text-foreground')}>
              {currency(outstandingBalance)}
            </span>
            {hasDues && (
              <span className="text-[10px] font-medium text-destructive bg-destructive/10 px-1.5 py-0.5 inline-block rounded mt-1 w-fit">
                Has dues
              </span>
            )}
          </div>

          <div className="flex flex-col border-r border-border px-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Advance</span>
              <PiggyBank size={12} className="text-brand-green" />
            </div>
            <span className="text-lg font-semibold font-mono tabular-nums text-brand-green-deep">
              {currency(advanceBalance)}
            </span>
            <button 
              onClick={() => setShowAdjust(true)}
              className="text-brand-green hover:text-brand-green-deep font-medium text-[10px] underline mt-1 text-left"
            >
              Adjust
            </button>
          </div>

          <div className="flex flex-col border-r border-border px-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Net Position</span>
            <span className={cn(
              'text-lg font-semibold font-mono tabular-nums',
              (advanceBalance - outstandingBalance) >= 0 ? 'text-brand-green-deep' : 'text-destructive'
            )}>
              {currency(advanceBalance - outstandingBalance)}
            </span>
            <span className="text-[10px] text-muted-foreground mt-1">
              {advanceBalance >= outstandingBalance ? 'Credit available' : 'Payable'}
            </span>
          </div>

          <div className="flex flex-col pl-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Credit Limit</span>
            <span className="text-lg font-semibold font-mono tabular-nums text-foreground">
              {currency(customer.creditLimit)}
            </span>
            <span className="text-[10px] text-muted-foreground mt-1">
              {creditUsage > 80 ? 'Near limit' : creditUsage > 50 ? 'Moderate' : 'Standard'}
            </span>
          </div>
        </div>

        {/* Main Content (Three-Column) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column - Profile & Contact */}
          <div className="lg:col-span-3 self-stretch flex flex-col gap-3">
            {/* Profile Card */}
            <div className="bg-card border border-border rounded-xl p-4 flex-1">
              <div className="flex items-center gap-3 mb-3">
                <div className="size-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                  <span className="text-sm font-semibold text-primary">
                    {customer.firstName.charAt(0)}{customer.lastName.charAt(0)}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground truncate">{customer.firstName} {customer.lastName}</h3>
                  <p className="text-xs text-muted-foreground">{customer.customerCode}</p>
                </div>
              </div>

              {/* Personal Information */}
              <div className="pt-3 border-t border-border">
                <h4 className="text-xs font-semibold text-foreground mb-2">Personal Information</h4>
                <div className="space-y-2">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Customer Code</p>
                    <p className="text-xs text-foreground">{customer.customerCode}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">First Name</p>
                    <p className="text-xs text-foreground">{customer.firstName}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Last Name</p>
                    <p className="text-xs text-foreground">{customer.lastName}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Phone</p>
                    <p className="text-xs text-foreground">{customer.phoneNumber}</p>
                  </div>
                  {customer.email && (
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Email</p>
                      <p className="text-xs text-foreground">{customer.email}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Address */}
              {addr && (
                <div className="pt-3 mt-3 border-t border-border">
                  <h4 className="text-xs font-semibold text-foreground mb-2">Address</h4>
                  <div className="space-y-0.5">
                    {addr.street && <p className="text-xs text-foreground">{addr.street}</p>}
                    {addr.addressLine2 && <p className="text-xs text-foreground">{addr.addressLine2}</p>}
                    <p className="text-xs text-foreground">
                      {addr.city}{addr.district ? `, ${addr.district}` : ''}{addr.postalCode ? ` ${addr.postalCode}` : ''}
                    </p>
                    {addr.country && <p className="text-xs text-foreground">{addr.country}</p>}
                  </div>
                </div>
              )}

              {/* Timestamps */}
              <div className="pt-3 mt-3 border-t border-border">
                <h4 className="text-xs font-semibold text-foreground mb-2">Timestamps</h4>
                <div className="space-y-2">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Created</p>
                    <p className="text-xs text-foreground">{formatDate(customer.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Updated</p>
                    <p className="text-xs text-foreground">{formatDate(customer.updatedAt)}</p>
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="pt-3 mt-3 border-t border-border grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Orders</p>
                  <p className="text-xs font-semibold text-foreground">{customer.totalOrders}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Book No</p>
                  <p className="text-xs font-semibold text-foreground">{customer.bookNo || '—'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Center Column - Orders & Account */}
          <div className="lg:col-span-5 self-stretch flex flex-col gap-3">
            {/* Recent Orders */}
            <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-border flex justify-between items-center shrink-0">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <ShoppingBag size={14} className="text-brand-green" />
                  Recent Orders
                </h3>
                <button 
                  onClick={() => navigate(`/customers/${id}/orders`)}
                  className="text-brand-green font-medium text-xs hover:text-brand-green-deep transition-colors flex items-center gap-1"
                >
                  View All
                </button>
              </div>
              {ordersLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : orders.length === 0 ? (
                <div className="text-center py-6">
                  <ShoppingBag size={14} className="mx-auto text-muted-foreground/20 mb-1" />
                  <p className="text-xs text-muted-foreground">No orders yet</p>
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-card z-10">
                      <tr className="bg-muted/30 text-[10px] font-medium text-muted-foreground uppercase tracking-wider border-b border-border/50">
                        <th className="px-4 py-2.5">Order ID</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Amount (LKR)</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs">
                      {orders.slice(0, 5).map(order => (
                        <tr key={order.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => navigate(`/orders/${order.id}`)}>
                          <td className="px-4 py-2.5 font-semibold text-primary">#{order.orderNumber}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">{formatDate(order.createdAt)}</td>
                          <td className="px-4 py-2.5">
                            <span className={cn(
                              'px-1.5 py-0.5 rounded text-[10px] font-medium inline-flex items-center gap-0.5',
                              order.status === 'DELIVERED' ? 'bg-primary/10 text-primary border border-primary/20' :
                              order.status === 'CANCELLED' ? 'bg-destructive/10 text-destructive border border-destructive/20' :
                              'bg-muted text-muted-foreground border border-border'
                            )}>
                              {order.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className={cn('px-4 py-2.5 text-right font-mono tabular-nums', order.status === 'CANCELLED' ? 'text-muted-foreground line-through' : 'text-foreground')}>
                            {currency(order.totalAmount)}
                          </td>
                        </tr>
                      ))}
                      {Array.from({ length: Math.max(0, 5 - orders.length) }).map((_, i) => (
                        <tr key={`empty-${i}`} className="border-b border-border/50 last:border-0">
                          <td className="px-4 py-2.5 text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5 text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5 text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground/30">—</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {ordersTotalElements > 5 && (
                    <div className="border-t border-border py-2 px-4 flex items-center justify-end">
                      <button 
                        onClick={() => navigate(`/customers/${id}/orders`)}
                        className="text-brand-green font-medium text-[10px] hover:text-brand-green-deep transition-colors"
                      >
                        View all {ordersTotalElements} orders →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Account Status */}
            <div className="bg-card border border-border rounded-xl p-4 flex-1">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-4">
                <PiggyBank size={14} className="text-brand-green" />
                Account Status
              </h3>
              <div className="mb-4">
                <div className="flex justify-between items-end mb-2">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Credit Utilization</span>
                  <span className="text-sm font-semibold text-foreground">{creditUsage.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2 overflow-hidden flex border border-border/50">
                  <div
                    className={cn('h-full rounded-full', creditUsage > 80 ? 'bg-destructive' : creditUsage > 50 ? 'bg-brand-warn' : 'bg-brand-green')}
                    style={{ width: `${Math.min(creditUsage, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>{currency(outstandingBalance)} used</span>
                  <span>{currency(customer.creditLimit - outstandingBalance)} available</span>
                </div>
              </div>
              <div className="pt-4 border-t border-border">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <ShoppingBag size={14} /> Total Orders
                  </span>
                  <span className="text-sm font-semibold text-foreground">{customer.totalOrders}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Customer Journey */}
          <div className="lg:col-span-4 self-stretch flex flex-col gap-3">
            <div className="bg-card border border-border rounded-xl p-4 flex flex-col flex-1">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-4 shrink-0">
                <History size={14} className="text-brand-green" />
                Customer Journey
              </h3>
              <div className="relative overflow-y-auto space-y-0 pr-1 max-h-[480px]">
                {ordersLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : orders.length === 0 && advanceHistory.length === 0 && ledgerEntries.length === 0 ? (
                  <div className="text-center py-6">
                    <History size={14} className="mx-auto text-muted-foreground/20 mb-1" />
                    <p className="text-xs text-muted-foreground">No activity yet</p>
                  </div>
                ) : (
                  <div className="relative">
                    {/* Timeline items */}
                    <div className="space-y-0">
                      {/* End node - Now */}
                      <div className="relative flex gap-3">
                        <div className="relative flex flex-col items-center">
                          <div className="relative z-10 size-6 rounded-full bg-muted border-2 border-border flex items-center justify-center shrink-0">
                            <div className="size-2 rounded-full bg-muted-foreground/50" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0 pt-0.5">
                          <p className="text-[10px] text-muted-foreground">Now</p>
                        </div>
                      </div>

                      {/* Line segment */}
                      <div className="flex gap-3">
                        <div className="flex flex-col items-center w-6">
                          <div className="w-0.5 h-4 bg-border" />
                        </div>
                        <div className="flex-1" />
                      </div>

                      {ledgerEntries.slice(0, 3).map((entry, idx) => (
                        <div key={entry.id}>
                          <div className="relative flex gap-3">
                            <div className="relative flex flex-col items-center">
                              <div className={cn('relative z-10 size-6 rounded-full border-2 flex items-center justify-center shrink-0',
                                entry.debit > 0 ? 'bg-destructive/10 border-destructive' : 'bg-brand-green/10 border-brand-green'
                              )}>
                                {entry.debit > 0 ? <AlertTriangle size={10} className="text-destructive" /> : <CheckCircle size={10} className="text-brand-green" />}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0 pt-0.5">
                              <p className="text-[10px] font-medium text-muted-foreground mb-1">{formatDateTime(entry.createdAt)}</p>
                              <div className="bg-muted/30 p-2.5 rounded-lg border border-border/50">
                                <p className="text-xs text-foreground">{entry.description}</p>
                                <p className={cn('text-xs font-mono tabular-nums mt-1', entry.debit > 0 ? 'text-destructive' : 'text-brand-green-deep')}>
                                  {entry.debit > 0 ? '-' : '+'}{currency(entry.debit > 0 ? entry.debit : entry.credit)}
                                </p>
                              </div>
                            </div>
                          </div>
                          {/* Line segment */}
                          <div className="flex gap-3">
                            <div className="flex flex-col items-center w-6">
                              <div className="w-0.5 h-4 bg-border" />
                            </div>
                            <div className="flex-1" />
                          </div>
                        </div>
                      ))}

                      {advanceHistory.slice(0, 3).map(tx => (
                        <div key={tx.id}>
                          <div className="relative flex gap-3">
                            <div className="relative flex flex-col items-center">
                              <div className={cn('relative z-10 size-6 rounded-full border-2 flex items-center justify-center shrink-0',
                                tx.amount >= 0 ? 'bg-brand-green/10 border-brand-green' : 'bg-destructive/10 border-destructive'
                              )}>
                                {tx.amount >= 0 ? <PiggyBank size={10} className="text-brand-green" /> : <AlertTriangle size={10} className="text-destructive" />}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0 pt-0.5">
                              <p className="text-[10px] font-medium text-muted-foreground mb-1">{formatDateTime(tx.createdAt)}</p>
                              <div className="bg-muted/30 p-2.5 rounded-lg border border-border/50">
                                <p className="text-xs text-foreground"><span className="font-semibold">Advance {tx.amount >= 0 ? 'Payment' : 'Deduction'}</span></p>
                                <p className={cn('text-xs font-mono tabular-nums mt-1', tx.amount >= 0 ? 'text-brand-green-deep' : 'text-destructive')}>
                                  {tx.amount >= 0 ? '+' : ''}{currency(tx.amount)}
                                </p>
                              </div>
                            </div>
                          </div>
                          {/* Line segment */}
                          <div className="flex gap-3">
                            <div className="flex flex-col items-center w-6">
                              <div className="w-0.5 h-4 bg-border" />
                            </div>
                            <div className="flex-1" />
                          </div>
                        </div>
                      ))}

                      {orders.slice(0, 5).map(order => (
                        <div key={order.id}>
                          <div className="relative flex gap-3">
                            <div className="relative flex flex-col items-center">
                              <div className="relative z-10 size-6 rounded-full bg-brand-green/10 border-2 border-brand-green flex items-center justify-center shrink-0">
                                <ShoppingBag size={10} className="text-brand-green" />
                              </div>
                            </div>
                            <div className="flex-1 min-w-0 pt-0.5">
                              <p className="text-[10px] font-medium text-muted-foreground mb-1">{formatDateTime(order.createdAt)}</p>
                              <div className="bg-muted/30 p-2.5 rounded-lg border border-border/50">
                                <p className="text-xs text-foreground"><span className="font-semibold">Order #{order.orderNumber}</span> {order.status === 'DELIVERED' ? 'delivered successfully' : order.status.toLowerCase()}</p>
                                <p className="text-xs font-mono tabular-nums text-foreground mt-1">{currency(order.totalAmount)}</p>
                              </div>
                            </div>
                          </div>
                          {/* Line segment */}
                          <div className="flex gap-3">
                            <div className="flex flex-col items-center w-6">
                              <div className="w-0.5 h-4 bg-border" />
                            </div>
                            <div className="flex-1" />
                          </div>
                        </div>
                      ))}

                      {/* Start node - Customer Created */}
                      <div className="relative flex gap-3">
                        <div className="relative flex flex-col items-center">
                          <div className="relative z-10 size-6 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center shrink-0">
                            <div className="size-2 rounded-full bg-primary" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0 pt-0.5">
                          <p className="text-[10px] font-medium text-muted-foreground">{formatDateTime(customer.createdAt)}</p>
                          <p className="text-xs text-foreground mt-0.5">Customer created</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Adjust Advance Dialog */}
      <Dialog open={showAdjust} onOpenChange={setShowAdjust}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Advance Balance</DialogTitle>
            <DialogDescription>
              {customer.firstName} {customer.lastName} — Current: {currency(advanceBalance)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="adjust-amount">Amount</Label>
              <Input
                id="adjust-amount"
                type="number"
                step="0.01"
                value={adjustAmount}
                onChange={e => setAdjustAmount(e.target.value)}
                placeholder="Positive adds, negative deducts"
              />
              <p className="text-xs text-muted-foreground">Enter positive to add, negative to deduct</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjust-description">Description</Label>
              <Input
                id="adjust-description"
                value={adjustDescription}
                onChange={e => setAdjustDescription(e.target.value)}
                placeholder="Reason for adjustment"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" className="h-8" onClick={() => setShowAdjust(false)}>Cancel</Button>
            <Button size="sm" className="h-8 gap-1.5" onClick={handleAdjustAdvance} disabled={adjusting || !adjustAmount || !adjustDescription.trim()}>
              {adjusting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
