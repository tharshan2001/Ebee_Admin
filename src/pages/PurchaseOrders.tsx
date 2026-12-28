import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Receipt } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { useServerPage } from '@/hooks/useServerPage'
import { purchaseOrderService, type PurchaseOrderResponse, type PurchaseOrderStatus, type PurchasePaymentStatus } from '../services/purchaseOrderService'

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'ORDERED', label: 'Ordered' },
  { value: 'PARTIALLY_RECEIVED', label: 'Partly received' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const STATUS_VARIANTS: Record<PurchaseOrderStatus, 'neutral' | 'warning' | 'info' | 'success' | 'error'> = {
  ORDERED: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
  RETURNED: 'error',
  CANCELLED: 'error',
}

const PAYMENT_STATUS_VARIANTS: Record<PurchasePaymentStatus, 'success' | 'warning' | 'error'> = {
  PAID: 'success',
  PARTIALLY_PAID: 'warning',
  UNPAID: 'error',
}

const money = (n: number | null | undefined) => `LKR ${(n ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dateFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })

/** Orders placed with suppliers, and what has arrived. */
export default function PurchaseOrders() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const statusFilter = searchParams.get('status') || ''
  const [typed, setTyped] = useState(search)

  const setParam = (key: string, value: string) =>
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value); else next.delete(key)
      return next
    }, { replace: true })

  useEffect(() => {
    const t = setTimeout(() => {
      // Someone who has already clicked through to another page must not be pulled back here.
      if (window.location.pathname === '/purchase-orders') setParam('search', typed.trim())
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed])

  const { ref: tableRef, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await purchaseOrderService.getAllPurchaseOrders({
      page, size, search: search || undefined, status: statusFilter || undefined }) }),
    `${search}|${statusFilter}`, "Couldn't load purchase orders")
  const orders: PurchaseOrderResponse[] = result?.page.content ?? []
  const nothingYet = !loading && !search && !statusFilter && pager.total === 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Search" placeholder="Search a PO number or supplier" className="h-8 w-64 text-sm" value={typed} onChange={e => setTyped(e.target.value)} />
        <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" aria-label="Status" value={statusFilter}
          onChange={e => setParam('status', e.target.value)}>
          {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <Button className="ml-auto h-8" onClick={() => navigate('/purchase-orders/new')} data-testid="new-purchase-order">New purchase order</Button>
      </div>

      <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
          {nothingYet ? (
            <EmptyState icon={Receipt} title="No purchase orders yet" description="Order stock from a supplier and receive it when it arrives." />
          ) : !loading && orders.length === 0 ? (
            <EmptyState icon={Receipt} title="Nothing matches" description="Try another status or search." />
          ) : (
            <DataTable
            rows={orders}
            getRowKey={(order) => order.id}
            onRowClick={(order) => navigate(`/purchase-orders/${order.id}`)}
            columns={[
              { id: 'po-number', header: 'PO number', className: 'text-sm font-medium',
                cell: (order) => (
                  <>
                    {order.poNumber}
                  </>
                ) },
              { id: 'supplier', header: 'Supplier', className: 'text-sm text-muted-foreground',
                cell: (order) => (
                  <>
                    {order.supplierName}
                  </>
                ) },
              { id: 'date', header: 'Date', className: 'text-sm text-muted-foreground',
                cell: (order) => (
                  <>
                    {dateFmt.format(new Date(order.createdAt))}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (order) => (
                  <>
                    <Badge variant={STATUS_VARIANTS[order.status]}>{STATUS_OPTIONS.find(o => o.value === order.status)?.label ?? order.status}</Badge>
                  </>
                ) },
              { id: 'payment', header: 'Payment',
                cell: (order) => (
                  <>
                    {order.paymentStatus
                    ? <Badge variant={PAYMENT_STATUS_VARIANTS[order.paymentStatus]}>{order.paymentStatus === 'PARTIALLY_PAID' ? 'Partly paid' : order.paymentStatus.charAt(0) + order.paymentStatus.slice(1).toLowerCase()}</Badge>
                    : <span className="text-sm text-muted-foreground">-</span>}
                  </>
                ) },
              { id: 'items', header: 'Items', align: 'right', className: 'text-sm tabular-nums',
                cell: (order) => (
                  <>
                    {order.items?.length || 0}
                  </>
                ) },
              { id: 'total', header: 'Total', align: 'right', className: 'text-sm tabular-nums',
                cell: (order) => (
                  <>
                    <span className="font-medium">{money(order.totalAmount - (order.returnedAmount ?? 0))}</span>
                    {(order.returnedAmount ?? 0) > 0 && <span className="block text-xs text-muted-foreground">{money(order.returnedAmount)} returned</span>}
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </div>
    </div>
  )
}
