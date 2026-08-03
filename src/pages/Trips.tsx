import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Truck, Plus, Search } from 'lucide-react'
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { tripService, type TripResponse, type TripStatus, type CreateTripRequest } from '../services/tripService'
import { driverService, type DriverResponse } from '../services/driverService'
import { HeroStatsBanner } from '@/components/ui/hero-stats-banner'
import { DeliveryTruckIllustration } from '@/components/illustrations/delivery-truck'
import { cn } from '@/lib/utils'

const STATUS_CONFIG: Record<TripStatus, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PLANNED: { label: 'Planning', variant: 'info' },
  IN_PROGRESS: { label: 'In Progress', variant: 'warning' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'error' },
}

export default function Trips() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const [trips, setTrips] = useState<TripResponse[]>([])
  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [formData, setFormData] = useState<CreateTripRequest>({
    name: '',
    driverId: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const statusFilter = searchParams.get('status') as TripStatus | null
  const driverFilter = searchParams.get('driverId') || ''
  const search = searchParams.get('search') || ''

  const loadTrips = useCallback(async () => {
    setLoading(true)
    try {
      const data = await tripService.getTripsPaginated({
        page: currentPage,
        size: 10,
        sort: 'createdAt,desc',
        status: statusFilter || undefined,
        driverId: driverFilter || undefined,
      })
      setTrips(data.content)
      setTotalPages(data.totalPages)
      setTotalElements(data.totalElements)
    } catch {
      toast.error("Couldn't load trips")
    } finally {
      setLoading(false)
    }
  }, [currentPage, statusFilter, driverFilter])

  useEffect(() => {
    loadTrips()
  }, [loadTrips])

  useEffect(() => {
    setCurrentPage(0)
  }, [statusFilter, driverFilter])

  useEffect(() => {
    driverService.getAllDrivers().then(setDrivers).catch(() => {})
  }, [])

  const filteredTrips = trips.filter(trip =>
    !search || trip.name.toLowerCase().includes(search.toLowerCase()) || getDriverName(trip.driverId)?.toLowerCase().includes(search.toLowerCase())
  )

  function getDriverName(driverId: string | null, fallbackName?: string | null) {
    if (fallbackName) return fallbackName
    if (!driverId) return null
    const driver = drivers.find(d => d.id === driverId)
    return driver ? `${driver.firstName} ${driver.lastName}` : null
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!formData.name.trim()) {
      toast.error('Trip name is required')
      return
    }
    if (!formData.driverId) {
      toast.error('Driver is required')
      return
    }
    setSubmitting(true)
    try {
      const created = await tripService.createTrip(formData)
      setTrips(prev => [created, ...prev])
      toast.success('Trip created')
      setCreateOpen(false)
      navigate(`/trips/${created.id}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not create trip')
    } finally {
      setSubmitting(false)
    }
  }

  const viewTrip = (trip: TripResponse) => {
    navigate(`/trips/${trip.id}`)
  }

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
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
    return pages
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search trips..."
              value={search}
              onChange={e => setSearchParams(prev => {
                const next = new URLSearchParams(prev)
                if (e.target.value) next.set('search', e.target.value)
                else next.delete('search')
                return next
              })}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select
            value={statusFilter || ''}
            onValueChange={v => setSearchParams(prev => {
              const next = new URLSearchParams(prev)
              if (v) next.set('status', v)
              else next.delete('status')
              return next
            })}
          >
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Status</SelectItem>
              {(Object.keys(STATUS_CONFIG) as TripStatus[]).map(s => (
                <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={driverFilter}
            onValueChange={v => setSearchParams(prev => {
              const next = new URLSearchParams(prev)
              if (v) next.set('driverId', v)
              else next.delete('driverId')
              return next
            })}
          >
            <SelectTrigger className="w-48 h-8 text-xs">
              {driverFilter ? (
                (() => {
                  const driver = drivers.find(d => d.id === driverFilter)
                  return driver ? `${driver.firstName} ${driver.lastName}` : 'All Drivers'
                })()
              ) : (
                <SelectValue placeholder="All Drivers" />
              )}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Drivers</SelectItem>
              {drivers.map(d => (
                <SelectItem key={d.id} value={d.id}>
                  {d.firstName} {d.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ml-auto">
            <Button size="sm" className="h-8 gap-1.5" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Trip
            </Button>
          </div>
        </div>
      </div>

      {/* Banner */}
      <div className="shrink-0 overflow-hidden rounded-[20px]">
        <HeroStatsBanner
          title="Delivery Trips"
          subtitle="Organize and track your delivery routes"
          illustration={<DeliveryTruckIllustration className="h-36 w-auto" />}
          className="min-h-[140px] pb-6 [&>div>div]:pl-0 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-0 [&_p]:text-sm [&_p]:text-gray-500 [&_p]:mt-0.5"
        >
          <></>
        </HeroStatsBanner>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 pt-4">
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
          </div>
        ) : filteredTrips.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No trips found"
            description="Create a trip to start organizing deliveries"
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/50">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">#</TableHead>
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Trip</TableHead>
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Driver</TableHead>
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Orders</TableHead>
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Amount</TableHead>
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Status</TableHead>
                  <TableHead className="px-4 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Date</TableHead>
                  <TableHead className="px-4 bg-transparent text-right w-[80px] text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {filteredTrips.map((trip, index) => (
                  <TableRow
                    key={trip.id}
                    className="group"
                  >
                    <TableCell className="px-4 py-3">
                      <span className="text-xs text-muted-foreground tabular-nums">{currentPage * 10 + index + 1}</span>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="text-sm font-medium text-foreground truncate cursor-pointer" onClick={() => viewTrip(trip)}>{trip.name}</p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="text-sm text-muted-foreground">{getDriverName(trip.driverId, trip.driverName) || 'No driver'}</p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="text-sm text-muted-foreground">{trip.orderCount}</p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="text-sm font-medium tabular-nums">Rs. {trip.expectedAmount.toLocaleString()}</p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge variant={STATUS_CONFIG[trip.status].variant}>{STATUS_CONFIG[trip.status].label}</Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {trip.startDate} {trip.endDate !== trip.startDate && ` - ${trip.endDate}`}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                        <div className="flex flex-col items-center gap-0.5">
                          <Button variant="ghost" size="icon-sm" onClick={() => viewTrip(trip)}>
                            <ExternalLinkIcon className="size-3.5" />
                          </Button>
                          <span className="text-[9px] text-muted-foreground">View</span>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalElements > 0 && (
        <div className="shrink-0 border-t border-border py-2.5 flex items-center justify-between text-sm text-muted-foreground">
          <p className="text-sm text-muted-foreground">
            Showing {currentPage * 10 + 1}&ndash;{Math.min((currentPage + 1) * 10, totalElements)} of {totalElements} trips
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 0}
              onClick={() => setCurrentPage(p => p - 1)}
              className="h-8"
            >
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {getPageNumbers().map((p, i) =>
              typeof p === 'string' ? (
                <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
              ) : (
                <Button
                  key={p}
                  variant={p === currentPage + 1 ? 'default' : 'outline'}
                  size="sm"
                  className="min-w-9 h-8 text-xs"
                  onClick={() => setCurrentPage(p - 1)}
                >
                  {p}
                </Button>
              )
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages - 1}
              onClick={() => setCurrentPage(p => p + 1)}
              className="h-8"
            >
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Create Trip</DialogTitle>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="trip-name">Trip Name *</Label>
              <Input
                id="trip-name"
                value={formData.name}
                onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Colombo Morning Route"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="driver">Driver *</Label>
              <Select value={formData.driverId} onValueChange={v => setFormData(p => ({ ...p, driverId: v }))}>
                <SelectTrigger id="driver" className="w-full">
                  {formData.driverId ? (
                    (() => {
                      const driver = drivers.find(d => d.id === formData.driverId)
                      return driver ? `${driver.firstName} ${driver.lastName}` : <SelectValue placeholder="Select driver" />
                    })()
                  ) : (
                    <SelectValue placeholder="Select driver" />
                  )}
                </SelectTrigger>
                <SelectContent>
                  {drivers.length === 0 ? (
                    <SelectItem value="" disabled>No drivers available</SelectItem>
                  ) : drivers.map(d => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.firstName} {d.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="start-date">Start Date *</Label>
                <Input
                  id="start-date"
                  type="date"
                  value={formData.startDate}
                  onChange={e => setFormData(p => ({ ...p, startDate: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="end-date">End Date *</Label>
                <Input
                  id="end-date"
                  type="date"
                  value={formData.endDate}
                  onChange={e => setFormData(p => ({ ...p, endDate: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                value={formData.notes || ''}
                onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))}
                placeholder="Optional notes"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-8" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Trip'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
