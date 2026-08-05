import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Pencil, MapPin, Phone, Mail, ShoppingBag, History, Loader2, BookOpen, ChevronRightIcon, Verified, AlertTriangle, PiggyBank, CheckCircle } from 'lucide-react'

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
      orderService.getCustomerOrdersPaginated(id, { page: ordersPage, size: 10, sort: 'createdAt,desc' })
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
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="p-6 flex flex-col gap-8 max-w-[1440px] mx-auto">
          {/* Page Header */}
          <header className="flex items-center justify-between shrink-0">
            <div className="flex items-start gap-3 min-w-0">
              <button onClick={() => navigate('/customers')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to customers">
                <ChevronRightIcon size={16} className="rotate-180" />
              </button>
              <div className="min-w-0 space-y-0.5">
                <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">{customer.firstName} {customer.lastName}</h1>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span>Customers</span>
                  <ChevronRightIcon size={12} />
                  <span className="text-foreground font-medium">{customer.firstName} {customer.lastName}</span>
                </div>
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
          </header>

          {/* Profile Section */}
          <section className="bg-card border border-border rounded-xl p-6 relative">
            <span className={cn(
              'absolute top-4 right-4 px-2 py-0.5 rounded-md font-medium text-xs flex items-center gap-1',
              hasDues ? 'bg-destructive/10 text-destructive border border-destructive/20' : 'bg-brand-green/10 text-brand-green-deep border border-brand-green/30'
            )}>
              {hasDues ? <AlertTriangle size={14} /> : <CheckCircle size={14} />}
              {hasDues ? 'Has Dues' : 'Cleared'}
            </span>
            <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-brand-green to-brand-green-deep flex items-center justify-center text-white text-2xl font-bold shadow-sm shrink-0">
                {customer.firstName[0]}{customer.lastName[0]}
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-semibold text-foreground tracking-tight mb-1">{customer.firstName} {customer.lastName}</h2>
                <p className="text-xs text-muted-foreground font-medium mb-4">Customer Code: {customer.customerCode}</p>
                <div className="flex flex-wrap gap-x-8 gap-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone size={16} />
                    <span>{customer.phoneNumber}</span>
                  </div>
                  {customer.email && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Mail size={16} />
                      <span>{customer.email}</span>
                    </div>
                  )}
                  {customer.bookNo && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <BookOpen size={16} />
                      <span>Book No: {customer.bookNo}</span>
                    </div>
                  )}
                  {addr && (
                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                      <MapPin size={16} className="shrink-0 mt-0.5" />
                      <span className="leading-relaxed">
                        {[addr.street, addr.addressLine2].filter(Boolean).join(', ')}
                        {addr.street || addr.addressLine2 ? ', ' : ''}
                        {addr.city}{addr.district ? `, ${addr.district}` : ''}{addr.postalCode ? ` ${addr.postalCode}` : ''}
                        {addr.country ? `, ${addr.country}` : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Key Metrics */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Outstanding Balance */}
            <div className={cn(
              'bg-card border border-border rounded-xl p-5 border-l-4',
              hasDues ? 'border-l-destructive' : 'border-l-border'
            )}>
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Outstanding Balance</span>
                {hasDues && <AlertTriangle size={16} className="text-destructive" />}
              </div>
              <p className={cn('text-2xl font-bold font-mono tabular-nums', hasDues ? 'text-destructive' : 'text-foreground')}>
                {currency(outstandingBalance)}
              </p>
              {hasDues && (
                <div className="mt-2 text-[10px] font-medium text-destructive bg-destructive/10 px-2 py-0.5 inline-block rounded">
                  Has outstanding dues
                </div>
              )}
            </div>

            {/* Advance Balance */}
            <div className="bg-card border border-border rounded-xl p-5 border-l-4 border-l-brand-green">
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Advance Balance</span>
                <PiggyBank size={16} className="text-brand-green" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-brand-green-deep">
                {currency(advanceBalance)}
              </p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">Available for orders</span>
                <button 
                  onClick={() => setShowAdjust(true)}
                  className="text-brand-green hover:text-brand-green-deep font-medium text-[10px] underline"
                >
                  Adjust
                </button>
              </div>
            </div>

            {/* Net Position */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Net Position</span>
                <PiggyBank size={16} className="text-muted-foreground" />
              </div>
              <p className={cn(
                'text-2xl font-bold font-mono tabular-nums',
                (advanceBalance - outstandingBalance) >= 0 ? 'text-brand-green-deep' : 'text-destructive'
              )}>
                {currency(advanceBalance - outstandingBalance)}
              </p>
              <div className="mt-2 text-[10px] text-muted-foreground">
                {advanceBalance >= outstandingBalance ? 'Credit available' : 'Payable to company'}
              </div>
            </div>

            {/* Credit Limit */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Credit Limit</span>
                <PiggyBank size={16} className="text-primary" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-foreground">
                {currency(customer.creditLimit)}
              </p>
              <div className="mt-2 text-[10px] text-muted-foreground">
                {creditUsage > 80 ? 'Near limit' : creditUsage > 50 ? 'Moderate usage' : 'Standard tier'}
              </div>
            </div>
          </section>

          {/* Main Content (Two-Column) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              {/* Customer Journey Timeline */}
              <div className="bg-card border border-border rounded-xl p-4">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-4">
                  <History size={14} className="text-brand-green" />
                  Customer Journey
                </h3>
                <div className="relative border-l-2 border-brand-green/30 ml-3 pl-6 space-y-5">
                  {ordersLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : orders.length === 0 && advanceHistory.length === 0 && ledgerEntries.length === 0 ? (
                    <div className="text-center py-8">
                      <History size={16} className="mx-auto text-muted-foreground/20 mb-1" />
                      <p className="text-xs text-muted-foreground">No activity yet</p>
                    </div>
                  ) : (
                    <>
                      {/* Orders */}
                      {orders.slice(0, 5).map(order => (
                        <div key={order.id} className="relative">
                          <div className="absolute -left-[35px] bg-card p-1 rounded-full border-2 border-brand-green text-brand-green">
                            <ShoppingBag size={14} />
                          </div>
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">{formatDateTime(order.createdAt)}</p>
                            <div className="bg-muted/30 p-3 rounded-lg border border-border/50 inline-block">
                              <p className="text-sm text-foreground"><span className="font-semibold">Order #{order.orderNumber}</span> {order.status === 'DELIVERED' ? 'delivered successfully' : order.status.toLowerCase()}</p>
                              <p className="text-sm font-mono tabular-nums text-foreground mt-1">{currency(order.totalAmount)}</p>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Advance History */}
                      {advanceHistory.slice(0, 3).map(tx => (
                        <div key={tx.id} className="relative">
                          <div className={cn('absolute -left-[35px] bg-card p-1 rounded-full border-2',
                            tx.amount >= 0 ? 'border-brand-green text-brand-green' : 'border-destructive text-destructive'
                          )}>
                            {tx.amount >= 0 ? <PiggyBank size={14} /> : <AlertTriangle size={14} />}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">{formatDateTime(tx.createdAt)}</p>
                            <div className="bg-muted/30 p-3 rounded-lg border border-border/50 inline-block">
                              <p className="text-sm text-foreground"><span className="font-semibold">Advance {tx.amount >= 0 ? 'Payment' : 'Deduction'}</span> received</p>
                              <p className={cn('text-sm font-mono tabular-nums mt-1', tx.amount >= 0 ? 'text-brand-green-deep' : 'text-destructive')}>
                                {tx.amount >= 0 ? '+' : ''}{currency(tx.amount)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Ledger Entries */}
                      {ledgerEntries.slice(0, 3).map(entry => (
                        <div key={entry.id} className="relative">
                          <div className={cn('absolute -left-[35px] bg-card p-1 rounded-full border-2',
                            entry.debit > 0 ? 'border-destructive text-destructive' : 'border-brand-green text-brand-green'
                          )}>
                            {entry.debit > 0 ? <AlertTriangle size={14} /> : <CheckCircle size={14} />}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">{formatDateTime(entry.createdAt)}</p>
                            <div className="bg-muted/30 p-3 rounded-lg border border-border/50 inline-block">
                              <p className="text-sm text-foreground">{entry.description}</p>
                              <p className={cn('text-sm font-mono tabular-nums mt-1', entry.debit > 0 ? 'text-destructive' : 'text-brand-green-deep')}>
                                {entry.debit > 0 ? '-' : '+'}{currency(entry.debit > 0 ? entry.debit : entry.credit)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              {/* Recent Orders */}
              <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-border flex justify-between items-center">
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
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-muted/30 text-[10px] font-medium text-muted-foreground uppercase tracking-wider border-b border-border/50">
                          <th className="px-4 py-2">Order ID</th>
                          <th className="px-4 py-2">Date</th>
                          <th className="px-4 py-2">Status</th>
                          <th className="px-4 py-2 text-right">Amount (LKR)</th>
                        </tr>
                      </thead>
                      <tbody className="text-xs">
                        {orders.slice(0, 5).map(order => (
                          <tr key={order.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors cursor-pointer last:border-0" onClick={() => navigate(`/orders/${order.id}`)}>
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
              <div className="bg-card border border-border rounded-xl p-4">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-4">
                  <PiggyBank size={14} className="text-brand-green" />
                  Account Status
                </h3>
                <div className="mb-5">
                  <div className="flex justify-between items-end mb-2">
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Credit Utilization</span>
                    <span className="text-sm font-semibold text-foreground">{creditUsage.toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden flex border border-border/50">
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
                <div className="space-y-4 pt-4 border-t border-border">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground flex items-center gap-2">
                      <Verified size={16} /> Customer Tier
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 bg-brand-green/10 rounded text-brand-green-deep border border-brand-green/20">Premium</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground flex items-center gap-2">
                      <ShoppingBag size={16} /> Total Orders YTD
                    </span>
                    <span className="text-sm font-semibold text-foreground">{customer.totalOrders}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Adjust Advance Dialog */}
      <Dialog open={showAdjust} onOpenChange={setShowAdjust}>
        <DialogContent className="sm:max-w-sm">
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
            <Button variant="outline" onClick={() => setShowAdjust(false)}>Cancel</Button>
            <Button onClick={handleAdjustAdvance} disabled={adjusting || !adjustAmount || !adjustDescription.trim()}>
              {adjusting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
