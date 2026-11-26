import { BalanceMismatchBanner } from '@/components/finance/BalanceCheck'
import { useState, useEffect, useMemo, useCallback } from 'react'
import { motion } from 'motion/react'
import { Receipt, ArrowUpRight, Loader2, History, Plus, CreditCard, SearchIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { SkeletonTable } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { toast } from '@/lib/toast'
import { customerService, type CustomerResponse, type CustomerBalanceResponse, type AdvanceTransactionResponse } from '../services/customerService'
import { orderService, type OrderResponse } from '../services/orderService'
import { useCustomerDuesFeed, type CustomerDuesChangedEvent } from '../hooks/useCustomerDuesFeed'
import { cn } from '@/lib/utils'
const formatCurrency = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const pageTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
}

const staggerItem = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2 } },
}

export default function CustomerAdvance() {
  const [allCustomers, setAllCustomers] = useState<CustomerResponse[]>([])
  const [balances, setBalances] = useState<Record<string, CustomerBalanceResponse>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerResponse | null>(null)
  const [selectedBalance, setSelectedBalance] = useState<CustomerBalanceResponse | null>(null)
  const [showAddAdvance, setShowAddAdvance] = useState(false)
  const [addAmount, setAddAmount] = useState('')
  const [addDescription, setAddDescription] = useState('')
  const [adding, setAdding] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [advanceHistory, setAdvanceHistory] = useState<AdvanceTransactionResponse[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [showPayDues, setShowPayDues] = useState(false)
  const [customerOrders, setCustomerOrders] = useState<OrderResponse[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [payingOrder, setPayingOrder] = useState<OrderResponse | null>(null)
  const [showSinglePayment, setShowSinglePayment] = useState(false)
  const [payingFromAdvance, setPayingFromAdvance] = useState(false)

  useEffect(() => {
    loadCustomers()
  }, [])

  const handleDuesUpdate = useCallback((event: CustomerDuesChangedEvent) => {
    setBalances(prev => ({
      ...prev,
      [event.customerId]: {
        customerId: event.customerId,
        customerName: event.customerName,
        outstandingBalance: event.outstandingBalance,
        advanceBalance: event.advanceBalance,
      },
    }))
  }, [])

  useCustomerDuesFeed(handleDuesUpdate)

  const loadCustomers = async () => {
    setLoading(true)
    try {
      const data = await customerService.getAllCustomers({ size: 1000 })
      setAllCustomers(data)
      const balanceEntries = await Promise.all(
        data.map(c => customerService.getCustomerBalance(c.id).then(b => [c.id, b]))
      )
      setBalances(Object.fromEntries(balanceEntries))
    } catch {
      toast.error("Couldn't load customers")
    } finally {
      setLoading(false)
    }
  }

  const filteredCustomers = useMemo(() => {
    return allCustomers.filter(c => {
      const q = search.toLowerCase()
      const matchesSearch = `${c.firstName} ${c.lastName}`.toLowerCase().includes(q)
        || c.phoneNumber.toLowerCase().includes(q)
      if (!matchesSearch) return false
      const bal = balances[c.id]
      return (bal?.advanceBalance ?? 0) > 0
    })
  }, [allCustomers, search, balances])

  const totalAdvance = useMemo(
    () => Object.values(balances).reduce((s, b) => s + (b.advanceBalance ?? 0), 0),
    [balances],
  )

  const customersWithAdvance = filteredCustomers.length

  const handleViewHistory = async (customer: CustomerResponse, balance: CustomerBalanceResponse) => {
    setSelectedCustomer(customer)
    setSelectedBalance(balance)
    setShowHistory(true)
    setHistoryLoading(true)
    try {
      const hist = await customerService.getAdvanceHistory(customer.id)
      setAdvanceHistory(hist.content)
    } catch {
      toast.error("Couldn't load advance history")
    } finally {
      setHistoryLoading(false)
    }
  }

  const handleAddAdvance = async () => {
    if (!selectedCustomer || !addAmount || !addDescription.trim()) return
    const amount = parseFloat(addAmount)
    if (isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid positive amount')
      return
    }
    setAdding(true)
    try {
      await customerService.adjustAdvance(selectedCustomer.id, amount, addDescription.trim())
      toast.success(`Added ${formatCurrency(amount)} to advance balance`)
      setShowAddAdvance(false)
      setAddAmount('')
      setAddDescription('')
      loadCustomers()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't add advance")
    } finally {
      setAdding(false)
    }
  }

  const handlePayDues = async (customer: CustomerResponse, balance: CustomerBalanceResponse) => {
    setSelectedCustomer(customer)
    setSelectedBalance(balance)
    setShowPayDues(true)
    setOrdersLoading(true)
    try {
      const orders = await orderService.getOrdersByCustomerId(customer.id, 'UNPAID,PARTIALLY_PAID')
      setCustomerOrders(orders)
    } catch {
      toast.error("Couldn't load customer orders")
    } finally {
      setOrdersLoading(false)
    }
  }

  const handleUseAdvanceForOrder = async (order: OrderResponse) => {
    if (!selectedBalance) return
    const amount = Math.min(order.outstandingBalance, selectedBalance.advanceBalance)
    if (amount <= 0) {
      toast.error('No advance balance available')
      return
    }
    setPayingFromAdvance(true)
    try {
      await orderService.useAdvance(order.id, amount)
      toast.success(`Paid ${formatCurrency(amount)} from advance for ${order.orderNumber}`)
      setShowSinglePayment(false)
      setPayingOrder(null)
      loadCustomers()
      if (selectedCustomer) {
        const [bal, orders] = await Promise.all([
          customerService.getCustomerBalance(selectedCustomer.id),
          orderService.getOrdersByCustomerId(selectedCustomer.id, 'UNPAID,PARTIALLY_PAID')
        ])
        setSelectedBalance(bal)
        setCustomerOrders(orders)
      }
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't use advance")
    } finally {
      setPayingFromAdvance(false)
    }
  }

  return (
    <motion.div variants={pageTransition} initial="initial" animate="animate" className="space-y-6">
      <BalanceMismatchBanner />
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div variants={staggerItem}>
          <MetricCard icon={() => <KpiSquircleIcon icon={CreditCard} gradient="from-emerald-400 to-emerald-600" />} variant="squircle" label="Total Advance Balance" value={formatCurrency(totalAdvance)} />
        </motion.div>
        <motion.div variants={staggerItem}>
          <MetricCard icon={() => <KpiSquircleIcon icon={Receipt} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Customers with Advance" value={String(customersWithAdvance)} />
        </motion.div>
        <motion.div variants={staggerItem}>
          <MetricCard icon={() => <KpiSquircleIcon icon={CreditCard} gradient="from-amber-400 to-amber-600" />} variant="squircle" label="Average Advance" value={customersWithAdvance > 0 ? formatCurrency(totalAdvance / customersWithAdvance) : formatCurrency(0)} />
        </motion.div>
      </motion.div>

      <Card>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="relative max-w-sm">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {loading ? (
            <SkeletonTable rows={5} />
          ) : filteredCustomers.length === 0 ? (
            <EmptyState icon={CreditCard} title="No advance balances" description={search ? 'No customers match your search' : 'No customers have advance balance yet'} />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Advance Balance</TableHead>
                    <TableHead>Outstanding Dues</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.map(customer => {
                    const bal = balances[customer.id]
                    return (
                      <TableRow key={customer.id}>
                        <TableCell className="font-medium">{customer.firstName} {customer.lastName}</TableCell>
                        <TableCell>{customer.phoneNumber}</TableCell>
                        <TableCell>
                          <Badge variant="default" className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                            {formatCurrency(bal?.advanceBalance ?? 0)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {/* A negative balance means the customer is in credit, not that they owe a negative amount. */}
                          {(bal?.outstandingBalance ?? 0) < 0 ? (
                            <Badge variant="secondary">In credit {formatCurrency(-(bal?.outstandingBalance ?? 0))}</Badge>
                          ) : (
                            <Badge variant={(bal?.outstandingBalance ?? 0) > 0 ? 'destructive' : 'secondary'}>
                              {formatCurrency(bal?.outstandingBalance ?? 0)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => handleViewHistory(customer, bal!)} className="h-7 px-2 text-xs">
                              <History className="h-3.5 w-3.5 mr-1" />
                              History
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => {
                              setSelectedCustomer(customer)
                              setAddAmount('')
                              setAddDescription('')
                              setShowAddAdvance(true)
                            }} className="h-7 px-2 text-xs">
                              <Plus className="h-3.5 w-3.5 mr-1" />
                              Add
                            </Button>
                            {(bal?.outstandingBalance ?? 0) > 0 && (bal?.advanceBalance ?? 0) > 0 && (
                              <Button size="sm" variant="ghost" onClick={() => handlePayDues(customer, bal!)} className="h-7 px-2 text-xs text-emerald-600">
                                <ArrowUpRight className="h-3.5 w-3.5 mr-1" />
                                Pay Dues
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Advance Dialog */}
      <Dialog open={showAddAdvance} onOpenChange={setShowAddAdvance}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Advance Balance</DialogTitle>
            <DialogDescription>
              {selectedCustomer?.firstName} {selectedCustomer?.lastName} — Current: {formatCurrency(balances[selectedCustomer?.id ?? '']?.advanceBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="add-amount">Amount to Add</Label>
              <Input
                id="add-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={addAmount}
                onChange={e => setAddAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-description">Description</Label>
              <Input
                id="add-description"
                value={addDescription}
                onChange={e => setAddDescription(e.target.value)}
                placeholder="e.g., Customer prepaid, Cash deposit"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddAdvance(false)}>Cancel</Button>
            <Button onClick={handleAddAdvance} disabled={adding || !addAmount || !addDescription.trim()}>
              {adding ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
              Add Advance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Advance History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Advance History — {selectedCustomer?.firstName} {selectedCustomer?.lastName}</DialogTitle>
            <DialogDescription>
              Current Advance: {formatCurrency(selectedBalance?.advanceBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          {historyLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : advanceHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No advance transactions yet</p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {advanceHistory.map(tx => (
                <div key={tx.id} className="flex items-start justify-between p-3 rounded-lg border">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(tx.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn('text-sm font-semibold tabular-nums', tx.amount >= 0 ? 'text-emerald-600' : 'text-destructive')}>
                      {tx.amount >= 0 ? '+' : ''}{formatCurrency(tx.amount)}
                    </p>
                    <p className="text-xs text-muted-foreground">Bal: {formatCurrency(tx.balanceAfter)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowHistory(false)}>Close</Button>
            <Button onClick={() => {
              setShowHistory(false)
              setAddAmount('')
              setAddDescription('')
              setShowAddAdvance(true)
            }}>
              <Plus className="h-4 w-4 mr-1" />
              Add Advance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pay Dues from Advance Dialog */}
      <Dialog open={showPayDues} onOpenChange={setShowPayDues}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Pay Dues from Advance — {selectedCustomer?.firstName} {selectedCustomer?.lastName}</DialogTitle>
            <DialogDescription>
              Available Advance: {formatCurrency(selectedBalance?.advanceBalance ?? 0)} — Outstanding Dues: {formatCurrency(selectedBalance?.outstandingBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          {ordersLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : customerOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No outstanding orders</p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {customerOrders.map(order => (
                <div key={order.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(order.outstandingBalance)} outstanding
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={order.paymentStatus === 'UNPAID' ? 'destructive' : 'warning'}>
                      {order.paymentStatus}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPayingOrder(order)
                        setShowSinglePayment(true)
                      }}
                      disabled={(selectedBalance?.advanceBalance ?? 0) <= 0}
                    >
                      Pay from Advance
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayDues(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Use Advance for Single Order Dialog */}
      {payingOrder && (
        <Dialog open={showSinglePayment} onOpenChange={(open) => {
          if (!open) {
            setShowSinglePayment(false)
            setPayingOrder(null)
          }
        }}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Confirm Payment from Advance</DialogTitle>
              <DialogDescription>
                Use advance to pay for {payingOrder.orderNumber}
              </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Order Outstanding</span>
                <span className="font-medium">{formatCurrency(payingOrder.outstandingBalance)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Available Advance</span>
                <span className="font-medium">{formatCurrency(selectedBalance?.advanceBalance ?? 0)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold border-t pt-3">
                <span>Amount to Pay</span>
                <span className="text-emerald-600">
                  {formatCurrency(Math.min(payingOrder.outstandingBalance, selectedBalance?.advanceBalance ?? 0))}
                </span>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setShowSinglePayment(false)
                setPayingOrder(null)
              }}>Cancel</Button>
              <Button onClick={() => handleUseAdvanceForOrder(payingOrder)} disabled={payingFromAdvance}>
                {payingFromAdvance ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                Confirm Payment
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </motion.div>
  )
}
