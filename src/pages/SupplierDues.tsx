import { useState, useEffect, useMemo } from 'react'
import { motion } from 'motion/react'
import { WalletIcon, Loader2, MoreHorizontal } from 'lucide-react'
import { SearchBox } from '@/components/finance/SearchBox'
import { StatStrip } from '@/components/finance/StatStrip'
import { TablePager } from '@/components/finance/TablePager'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { usePagedRows } from '@/hooks/usePagedRows'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { SkeletonTable } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { toast } from '@/lib/toast'
import { supplierService, type SupplierResponse, type SupplierOutstandingOrdersResponse, type SupplierPaymentResponse, type SupplierLedgerEntry, type PurchasePaymentMethod, PurchasePaymentMethod as PPM } from '../services/supplierService'
import { cn } from '@/lib/utils'

const formatCurrency = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const pageTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

export default function SupplierDues() {
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierResponse | null>(null)
  const [outstandingOrders, setOutstandingOrders] = useState<SupplierOutstandingOrdersResponse | null>(null)
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [showOrders, setShowOrders] = useState(false)
  const [showPayment, setShowPayment] = useState(false)
  const [showAdjust, setShowAdjust] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PurchasePaymentMethod>(PPM.CASH)
  const [paymentDescription, setPaymentDescription] = useState('')
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [paymentResult, setPaymentResult] = useState<SupplierPaymentResponse | null>(null)
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustDate, setAdjustDate] = useState('')
  const [adjustDescription, setAdjustDescription] = useState('')
  const [adjusting, setAdjusting] = useState(false)
  const [showLedger, setShowLedger] = useState(false)
  const [ledgerEntries, setLedgerEntries] = useState<SupplierLedgerEntry[]>([])
  const [ledgerLoading, setLedgerLoading] = useState(false)

  useEffect(() => {
    loadSuppliers()
  }, [])

  const loadSuppliers = async () => {
    setLoading(true)
    try {
      const data = await supplierService.getSuppliersWithDues()
      setSuppliers(data)
    } catch {
      toast.error("Couldn't load suppliers")
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(
    () => suppliers.filter(s => {
      const q = search.toLowerCase()
      return s.name.toLowerCase().includes(q) || (s.phone?.toLowerCase().includes(q) ?? false)
    }),
    [suppliers, search],
  )

  const { ref: tableRef, shown, pager } = usePagedRows(filtered)

  const totalOutstanding = useMemo(
    () => suppliers.reduce((s, c) => s + (c.outstandingBalance ?? 0), 0),
    [suppliers],
  )

  const avgDue = suppliers.length > 0 ? totalOutstanding / suppliers.length : 0
  const largest = suppliers.reduce<SupplierResponse | null>(
    (top, s) => (!top || (s.outstandingBalance ?? 0) > (top.outstandingBalance ?? 0) ? s : top), null)

  const handleViewOrders = async (supplier: SupplierResponse) => {
    setSelectedSupplier(supplier)
    setShowOrders(true)
    setOrdersLoading(true)
    try {
      const data = await supplierService.getSupplierOutstandingOrders(supplier.id)
      setOutstandingOrders(data)
    } catch {
      toast.error("Couldn't load orders")
    } finally {
      setOrdersLoading(false)
    }
  }

  const handleViewLedger = async (supplier: SupplierResponse) => {
    setSelectedSupplier(supplier)
    setShowLedger(true)
    setLedgerLoading(true)
    try {
      const entries = await supplierService.getSupplierLedgerEntries(supplier.id)
      setLedgerEntries(entries)
    } catch {
      toast.error("Couldn't load ledger entries")
    } finally {
      setLedgerLoading(false)
    }
  }

  const handlePay = (supplier: SupplierResponse) => {
    setSelectedSupplier(supplier)
    setPaymentAmount(String(supplier.outstandingBalance))
    setPaymentMethod(PPM.CASH)
    setPaymentDescription('')
    setPaymentResult(null)
    setShowPayment(true)
  }

  const handleRecordPayment = async () => {
    if (!selectedSupplier) return
    const amount = Number.parseFloat(paymentAmount)
    if (!amount || amount <= 0) {
      toast.error('Enter a valid amount')
      return
    }
    setPaymentSaving(true)
    try {
      const result = await supplierService.recordSupplierPayment(
        selectedSupplier.id,
        amount,
        paymentMethod,
        paymentDescription || undefined
      )
      setPaymentResult(result)
      toast.success(`Payment of ${formatCurrency(amount)} recorded for ${selectedSupplier.name}`)
      loadSuppliers()
    } catch (e: unknown) {
      const axiosErr = e as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not record payment')
    } finally {
      setPaymentSaving(false)
    }
  }

  const handleAdjust = (supplier: SupplierResponse) => {
    setSelectedSupplier(supplier)
    setAdjustAmount('')
    setAdjustDate('')
    setAdjustDescription('')
    setShowAdjust(true)
  }

  const handleAdjustOutstanding = async () => {
    if (!selectedSupplier || !adjustAmount || !adjustDate || !adjustDescription.trim()) return
    const amount = Number.parseFloat(adjustAmount)
    if (isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid positive amount')
      return
    }
    setAdjusting(true)
    try {
      await supplierService.adjustOutstanding(selectedSupplier.id, {
        amount,
        date: adjustDate,
        description: adjustDescription.trim(),
      })
      toast.success(`Outstanding increased by ${formatCurrency(amount)}`)
      setShowAdjust(false)
      setAdjustAmount('')
      setAdjustDate('')
      setAdjustDescription('')
      loadSuppliers()
    } catch (e: unknown) {
      const axiosErr = e as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not adjust outstanding')
    } finally {
      setAdjusting(false)
    }
  }

  return (
    <motion.div variants={pageTransition} initial="initial" animate="animate" className="flex min-h-0 flex-1 flex-col gap-4">
      <StatStrip stats={[
        { label: 'We owe suppliers', value: formatCurrency(totalOutstanding), tone: totalOutstanding > 0 ? 'danger' : undefined },
        { label: 'Suppliers with dues', value: suppliers.length },
        { label: 'Average owed', value: formatCurrency(avgDue) },
        { label: 'Largest', value: formatCurrency(largest?.outstandingBalance ?? 0), hint: largest?.name },
      ]} />

      <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <SearchBox value={search} onChange={v => { setSearch(v); pager.setPage(0) }} />
        </div>
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
          {loading ? (
            <div className="p-4"><SkeletonTable rows={5} /></div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={WalletIcon} title={search ? 'No matching suppliers' : 'You owe no suppliers'} description={search ? 'Try another name or phone number' : undefined} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="w-44">Share of total</TableHead>
                  <TableHead className="text-right">We owe</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map(supplier => {
                  const owed = supplier.outstandingBalance ?? 0
                  const share = totalOutstanding > 0 ? owed / totalOutstanding : 0
                  const initials = supplier.name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
                  return (
                    <TableRow key={supplier.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{initials}</span>
                          <span className="text-sm font-medium">{supplier.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{supplier.contactPerson || '—'}</p>
                        <p className="text-xs tabular-nums text-muted-foreground">{supplier.phone || 'No phone'}</p>
                      </TableCell>
                      <TableCell>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-brand-green" style={{ width: `${Math.max(share, 0) * 100}%` }} />
                        </div>
                        <p className="mt-1 text-xs tabular-nums text-muted-foreground">{Math.round(share * 100)}%</p>
                      </TableCell>
                      <TableCell className="text-right text-sm font-semibold tabular-nums text-destructive">{formatCurrency(owed)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {owed > 0 && <Button size="sm" onClick={() => handlePay(supplier)} className="h-7 px-3 text-xs">Pay</Button>}
                          <Button size="sm" variant="outline" onClick={() => handleViewOrders(supplier)} className="h-7 px-3 text-xs">Orders</Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger aria-label={`More actions for ${supplier.name}`}
                              className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              <MoreHorizontal className="h-4 w-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onClick={() => handleViewLedger(supplier)}>Ledger history</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleAdjust(supplier)}>Adjust balance</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>
        <TablePager {...pager} />
      </section>

      {/* View Orders Dialog */}
      <Dialog open={showOrders} onOpenChange={setShowOrders}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Outstanding Orders — {selectedSupplier?.name}</DialogTitle>
            <DialogDescription>
              Total Outstanding: {formatCurrency(outstandingOrders?.totalOutstanding ?? 0)}
            </DialogDescription>
          </DialogHeader>
          {ordersLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : outstandingOrders?.orders.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No outstanding orders</p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {outstandingOrders?.orders.map(order => (
                <div key={order.orderId} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{order.poNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      Received: {order.receivedAt ? new Date(order.receivedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(order.outstandingBalance)} outstanding</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={order.outstandingBalance > 0 ? 'destructive' : 'secondary'}>
                      {order.outstandingBalance > 0 ? 'UNPAID' : 'PAID'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOrders(false)}>Close</Button>
            {selectedSupplier && (selectedSupplier.outstandingBalance ?? 0) > 0 && (
              <Button onClick={() => {
                setShowOrders(false)
                handlePay(selectedSupplier)
              }}>
                Pay All ({formatCurrency(selectedSupplier.outstandingBalance ?? 0)})
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={showPayment} onOpenChange={(open) => {
        if (!open) setPaymentResult(null)
        setShowPayment(open)
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              {selectedSupplier?.name} — Outstanding: {formatCurrency(selectedSupplier?.outstandingBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          {paymentResult ? (
            <div className="space-y-3 py-4">
              <div className="flex items-center gap-2 text-emerald-600">
                <span className="text-lg">✓</span>
                <p className="text-sm font-medium">Payment recorded successfully</p>
              </div>
              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <p className="flex justify-between"><span className="text-muted-foreground">Amount paid</span><span>{formatCurrency(paymentResult.amountPaid)}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Orders settled</span><span>{paymentResult.ordersSettled}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Remaining balance</span><span>{formatCurrency(paymentResult.remainingOutstanding)}</span></p>
              </div>
              <Button className="w-full" variant="outline" onClick={() => {
                setShowPayment(false)
                setPaymentResult(null)
              }}>
                Done
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="payment-method" className="text-xs text-muted-foreground mb-1.5 block">Payment Method</Label>
                  <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PurchasePaymentMethod)}>
                    <SelectTrigger id="payment-method" className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                      <SelectItem value="CREDIT">Credit</SelectItem>
                      <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="payment-description" className="text-xs text-muted-foreground mb-1.5 block">Description (Optional)</Label>
                  <Input
                    id="payment-description"
                    value={paymentDescription}
                    onChange={e => setPaymentDescription(e.target.value)}
                    placeholder="Payment description"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="payment-amount">Payment Amount</Label>
                  <Input
                    id="payment-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={selectedSupplier?.outstandingBalance ?? undefined}
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowPayment(false)}>Cancel</Button>
                <Button onClick={handleRecordPayment} disabled={paymentSaving}>
                  {paymentSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                  Record Payment
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Adjust Outstanding Dialog */}
      <Dialog open={showAdjust} onOpenChange={setShowAdjust}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Outstanding</DialogTitle>
            <DialogDescription>
              {selectedSupplier?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Current Outstanding: <span className="font-medium text-foreground">{formatCurrency(selectedSupplier?.outstandingBalance ?? 0)}</span>
            </p>
            <div className="space-y-2">
              <Label htmlFor="adjust-amount">Amount</Label>
              <Input
                id="adjust-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={adjustAmount}
                onChange={e => setAdjustAmount(e.target.value)}
                placeholder="Enter amount to add"
              />
              <p className="text-xs text-muted-foreground">Only positive amounts — adds to outstanding</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjust-date">Effective Date</Label>
              <Input
                id="adjust-date"
                type="date"
                value={adjustDate}
                onChange={e => setAdjustDate(e.target.value)}
              />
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
            <Button onClick={handleAdjustOutstanding} disabled={adjusting || !adjustAmount || !adjustDate || !adjustDescription.trim()}>
              {adjusting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Add Outstanding
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Ledger Dialog */}
      <Dialog open={showLedger} onOpenChange={setShowLedger}>
        <DialogContent className="sm:max-w-3xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Ledger History — {selectedSupplier?.name}</DialogTitle>
            <DialogDescription>
              Transaction history for this supplier
            </DialogDescription>
          </DialogHeader>
          {ledgerLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : ledgerEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No ledger entries</p>
          ) : (
            <div className="overflow-y-auto flex-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Effective Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead>Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledgerEntries.map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap">
                        {new Date(entry.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {entry.effectiveDate ? new Date(entry.effectiveDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {entry.transactionType}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {entry.description ?? '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.debit > 0 ? formatCurrency(entry.debit) : ''}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.credit > 0 ? formatCurrency(entry.credit) : ''}
                      </TableCell>
                      <TableCell className="max-w-[150px] truncate text-xs text-muted-foreground">
                        {entry.reference ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLedger(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
