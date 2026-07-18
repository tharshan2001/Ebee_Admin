import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Receipt } from 'lucide-react'
import { PlusIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { purchaseOrderService, type PurchaseOrderResponse, type PurchaseOrderStatus, type PurchasePaymentStatus } from '../services/purchaseOrderService'

const PAGE_SIZE = 10
const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PARTIALLY_RECEIVED', label: 'Partially Received' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const STATUS_VARIANTS: Record<PurchaseOrderStatus, 'neutral' | 'warning' | 'info' | 'success' | 'error'> = {
  DRAFT: 'neutral',
  PENDING: 'warning',
  APPROVED: 'info',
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

export default function PurchaseOrders() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const statusFilter = searchParams.get('status') || ''

  const [orders, setOrders] = useState<PurchaseOrderResponse[]>([])
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') {
          next.delete(key)
        } else {
          next.set(key, value)
        }
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const loadOrders = useCallback(async () => {
    setLoading(true)
    try {
      const pageData = await purchaseOrderService.getAllPurchaseOrders({
        page: currentPage - 1,
        size: PAGE_SIZE,
        search: search || undefined,
        status: statusFilter || undefined,
      })
      setOrders(pageData.content)
      setTotalElements(pageData.totalElements)
      setTotalPages(pageData.totalPages)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Failed to load purchase orders')
    } finally {
      setLoading(false)
    }
  }, [currentPage, search, statusFilter])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const totalFormatted = (amount: number | null | undefined) =>
    amount != null
      ? `LKR ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'LKR 0.00'

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-5 space-y-4">
        <div className="flex items-end gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search orders..."
              className="pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: undefined })}
            />
          </div>
          <Select
            value={statusFilter || 'all'}
            onValueChange={(v) => { const val = v ?? ''; updateSearchParams({ status: val === 'all' || val === '' ? undefined : val, page: undefined }) }}
          >
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map(opt => (
                <SelectItem key={opt.value || 'all'} value={opt.value || 'all'}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => navigate('/purchase-orders/new')} className="h-9 gap-1.5 rounded-xl px-5 ml-auto">
            <PlusIcon className="h-3.5 w-3.5" />
            Create PO
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-border/50 shadow-sm rounded-2xl overflow-hidden">
          <CardContent className="p-6">
            <Table>
              <TableHeader>
                <tr className="border-b border-border/50 text-xs text-muted-foreground">
                  <TableHead className="w-[50px] font-medium">#</TableHead>
                  <TableHead className="font-medium">PO Number</TableHead>
                  <TableHead className="font-medium">Supplier</TableHead>
                  <TableHead className="w-[90px] font-medium">Status</TableHead>
                  <TableHead className="w-[90px] font-medium">Payment</TableHead>
                  <TableHead className="w-[50px] font-medium text-center">Items</TableHead>
                  <TableHead className="w-[130px] font-medium text-right">Total</TableHead>
                  <TableHead className="w-[90px] font-medium">Created</TableHead>
                  <TableHead className="text-right w-[70px] font-medium">View</TableHead>
                </tr>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={9}><div className="py-8"><Skeleton className="h-8 w-full rounded-lg" /></div></TableCell>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={9}>
                      <div className="flex flex-col items-center justify-center py-14 text-center">
                        <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
                          <Receipt className="h-7 w-7 text-muted-foreground/50" />
                        </div>
                        <EmptyState icon={Receipt} title="No purchase orders yet" size="sm" />
                        <p className="text-xs text-muted-foreground mt-1">Create your first purchase order above</p>
                      </div>
                    </TableCell>
                  </tr>
                ) : (
                  orders.map((order, idx) => (
                    <tr key={order.id} className="border-b border-border/50 transition-colors hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/purchase-orders/${order.id}`)}>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">{(currentPage - 1) * PAGE_SIZE + idx + 1}</TableCell>
                      <TableCell><span className="text-sm font-medium font-mono">{order.poNumber}</span></TableCell>
                      <TableCell className="text-sm text-muted-foreground">{order.supplierName}</TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANTS[order.status]} className="text-[10px] px-2 py-0.5">
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {order.paymentStatus ? (
                          <Badge variant={PAYMENT_STATUS_VARIANTS[order.paymentStatus]} className="text-[10px] px-2 py-0.5">
                            {order.paymentStatus === 'PARTIALLY_PAID' ? 'Partial' : order.paymentStatus.charAt(0) + order.paymentStatus.slice(1).toLowerCase()}
                          </Badge>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-center tabular-nums text-muted-foreground">{order.items?.length || 0}</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-medium">{totalFormatted(order.totalAmount)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                          onClick={(e) => { e.stopPropagation(); navigate(`/purchase-orders/${order.id}`) }}
                        >
                          <ExternalLinkIcon className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </tr>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 border-t border-border/50 py-4 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * PAGE_SIZE + 1}&ndash;{Math.min(currentPage * PAGE_SIZE, totalElements)} of {totalElements}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="h-8 rounded-lg border-border/50"
            >
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {(() => {
              const pages: (number | string)[] = []
              if (totalPages <= 5) {
                for (let i = 1; i <= totalPages; i++) pages.push(i)
              } else {
                pages.push(1)
                if (currentPage > 3) pages.push('...')
                const start = Math.max(2, currentPage - 1)
                const end = Math.min(totalPages - 1, currentPage + 1)
                for (let i = start; i <= end; i++) pages.push(i)
                if (currentPage < totalPages - 2) pages.push('...')
                pages.push(totalPages)
              }
              return pages.map((page, i) =>
                typeof page === 'string' ? (
                  <span key={`e${i}`} className="px-1">...</span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? 'default' : 'outline'}
                    size="sm"
                    className="min-w-9 h-8 text-xs rounded-lg border-border/50"
                    onClick={() => setPage(page)}
                  >
                    {page}
                  </Button>
                )
              )
            })()}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="h-8 rounded-lg border-border/50"
            >
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
