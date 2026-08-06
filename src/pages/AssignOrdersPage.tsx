import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { toast } from '@/lib/toast'
import { SearchIcon, XIcon, ArrowLeft, Check, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { orderService, type OrderResponse } from '../services/orderService'
import { tripService, type TripResponse } from '../services/tripService'
import type { PageResponse } from '@/lib/pageResponse'
import { cn } from '@/lib/utils'

const DELIVERY_STATUS_CONFIG: Record<string, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PENDING: { label: 'Pending', variant: 'warning' },
  ASSIGNED: { label: 'Assigned', variant: 'info' },
  PICKED_UP: { label: 'Picked Up', variant: 'info' },
  IN_TRANSIT: { label: 'In Transit', variant: 'warning' },
  DELIVERED: { label: 'Delivered', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'error' },
}

export default function AssignOrdersPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [pageData, setPageData] = useState<PageResponse<OrderResponse> | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [districtFilter, setDistrictFilter] = useState('')
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set())
  const [submitting, setSubmitting] = useState(false)
  const [page, setPage] = useState(0)
  const pageSize = 20

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true)
      const data = await orderService.getUnassignedOrders({ page, size: pageSize, sort: 'createdAt,desc' })
      setPageData(data)
    } catch {
      toast.error("Couldn't load orders")
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const orders = useMemo(() => pageData?.content ?? [], [pageData])

  const districts = useMemo(() => {
    const set = new Set(orders.map(o => o.district).filter(Boolean) as string[])
    return Array.from(set).sort()
  }, [orders])

  const filteredOrders = useMemo(() => {
    let result = orders
    if (districtFilter) result = result.filter(o => o.district === districtFilter)
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter(o =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.customerPhone || '').includes(q) ||
        (o.district || '').toLowerCase().includes(q)
      )
    }
    return result
  }, [orders, districtFilter, searchQuery])

  const toggleOrder = (orderId: string) => {
    setSelectedOrderIds(prev => {
      const next = new Set(prev)
      if (next.has(orderId)) next.delete(orderId)
      else next.add(orderId)
      return next
    })
  }

  const handleAssignOrders = async () => {
    if (!id || selectedOrderIds.size === 0) return
    setSubmitting(true)
    try {
      const data = {
        orderIdsToAdd: Array.from(selectedOrderIds),
        orderIdsToRemove: [],
      }
      await tripService.addOrdersToTrip(id, data)
      toast.success(`${selectedOrderIds.size} orders assigned to trip`)
      navigate(`/trips/${id}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not assign orders')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSelectAll = () => {
    if (selectedOrderIds.size === filteredOrders.length) {
      setSelectedOrderIds(new Set())
    } else {
      setSelectedOrderIds(new Set(filteredOrders.map(o => o.id)))
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 border-b border-border">
        <div className="flex items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/trips/${id}`)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-semibold text-foreground">Assign Orders</h1>
            <p className="text-sm text-muted-foreground">
              Select orders to add to this trip
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {selectedOrderIds.size} selected
            </span>
            <Button
              onClick={handleAssignOrders}
              disabled={selectedOrderIds.size === 0 || submitting}
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Assigning...' : `Assign to Trip`}
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 px-6 pb-4">
          <div className="relative flex-1 max-w-[280px]">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search orders, customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-9 pr-9 text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="h-4 w-4" />
              </button>
            )}
          </div>
          <Select value={districtFilter} onValueChange={(v) => setDistrictFilter(v ?? '')}>
            <SelectTrigger className="w-[160px] h-9 text-sm">
              <SelectValue placeholder="All Districts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Districts</SelectItem>
              {districts.map(d => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSelectAll}
            className="h-9 text-sm"
          >
            {selectedOrderIds.size === filteredOrders.length ? 'Deselect All' : 'Select All'}
          </Button>
        </div>
      </div>

      {/* Orders List */}
      <div className="flex-1 overflow-y-auto min-h-0 p-6">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-lg" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <p className="text-sm text-muted-foreground">No unassigned orders found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredOrders.map(order => (
              <motion.div
                key={order.id}
                initial={false}
                whileHover={{ scale: 1.01 }}
                onClick={() => toggleOrder(order.id)}
                className={cn(
                  "rounded-lg border p-4 cursor-pointer transition-all",
                  selectedOrderIds.has(order.id)
                    ? "border-brand-green bg-brand-green/5 shadow-sm"
                    : "border-border bg-card hover:border-foreground/30"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {order.customerName || '—'}
                      </p>
                      {order.deliveryStatus && (
                        <Badge variant={DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.variant || 'neutral'} className="text-[10px] px-1.5 py-0">
                          {DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.label || order.deliveryStatus}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs tabular-nums text-muted-foreground font-mono mb-2">
                      {order.orderNumber}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {order.district && (
                        <>
                          <span>{order.district}</span>
                          {order.totalAmount && <span>·</span>}
                        </>
                      )}
                      {order.totalAmount && (
                        <span className="font-medium text-foreground">
                          Rs. {order.totalAmount.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className={cn(
                    "h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                    selectedOrderIds.has(order.id)
                      ? "border-brand-green bg-brand-green text-white"
                      : "border-muted-foreground/30"
                  )}>
                    {selectedOrderIds.has(order.id) && <Check className="h-3 w-3" />}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {pageData && pageData.totalPages > 1 && (
        <div className="shrink-0 border-t border-border bg-card px-6 py-3 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, pageData.totalElements)} of {pageData.totalElements}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={pageData.first}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: Math.min(pageData.totalPages, 5) }, (_, i) => {
              let pageNum: number
              if (pageData.totalPages <= 5) {
                pageNum = i
              } else if (page < 3) {
                pageNum = i
              } else if (page > pageData.totalPages - 4) {
                pageNum = pageData.totalPages - 5 + i
              } else {
                pageNum = page - 2 + i
              }
              return (
                <Button
                  key={pageNum}
                  variant={pageNum === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className="w-9"
                >
                  {pageNum + 1}
                </Button>
              )
            })}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.min(pageData.totalPages - 1, p + 1))}
              disabled={pageData.last}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Bottom Bar */}
      {selectedOrderIds.size > 0 && (
        <div className="shrink-0 border-t border-border bg-card px-6 py-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {selectedOrderIds.size} of {filteredOrders.length} orders selected
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedOrderIds(new Set())}
              >
                Clear Selection
              </Button>
              <Button
                onClick={handleAssignOrders}
                disabled={submitting}
              >
                <Plus className="h-4 w-4" />
                {submitting ? 'Assigning...' : `Assign ${selectedOrderIds.size} Orders`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
