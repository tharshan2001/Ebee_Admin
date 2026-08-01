import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { TruckIcon, PlusIcon, CalendarIcon, SearchIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { tripService, type TripResponse, type TripStatus, type CreateTripRequest } from '../services/tripService'
import { driverService, type DriverResponse } from '../services/driverService'
import { motion } from 'motion/react'
import { staggerContainer } from '../lib/animation'

const STATUS_CONFIG: Record<TripStatus, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PLANNING: { label: 'Planning', variant: 'info' },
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
      const data = await tripService.getTrips({
        status: statusFilter || undefined,
        driverId: driverFilter || undefined,
      })
      setTrips(data)
    } catch {
      toast.error("Couldn't load trips")
    } finally {
      setLoading(false)
    }
  }, [statusFilter, driverFilter])

  useEffect(() => {
    loadTrips()
  }, [loadTrips])

  useEffect(() => {
    driverService.getAllDrivers().then(setDrivers).catch(() => {})
  }, [])

  const filteredTrips = trips.filter(trip =>
    !search || trip.name.toLowerCase().includes(search.toLowerCase()) || trip.driverName?.toLowerCase().includes(search.toLowerCase())
  )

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

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center h-10 w-10 rounded-full bg-brand-green/10">
            <TruckIcon className="h-5 w-5 text-brand-green" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-foreground">Trips</h1>
            <p className="text-sm text-muted-foreground">Manage delivery trips</p>
          </div>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <PlusIcon className="h-4 w-4" />
          Create Trip
        </Button>
      </div>

      <div className="flex items-center gap-3 px-6 py-3 border-b border-border bg-muted/30">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search trips..."
            value={search}
            onChange={e => setSearchParams(prev => {
              const next = new URLSearchParams(prev)
              if (e.target.value) next.set('search', e.target.value)
              else next.delete('search')
              return next
            })}
            className="pl-9"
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
          <SelectTrigger className="w-40">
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
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Drivers" />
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
      </div>

      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
          </div>
        ) : filteredTrips.length === 0 ? (
          <EmptyState
            icon={<TruckIcon className="h-12 w-12 text-muted-foreground/40" />}
            title="No trips found"
            description="Create a trip to start organizing deliveries"
          />
        ) : (
          <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="p-6 space-y-3">
            {filteredTrips.map(trip => (
              <motion.div
                key={trip.id}
                variants={staggerItem}
                className="flex items-center gap-4 p-4 rounded-lg border border-border bg-card hover:border-foreground/20 transition-colors cursor-pointer"
                onClick={() => viewTrip(trip)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-foreground truncate">{trip.name}</p>
                    <Badge variant={STATUS_CONFIG[trip.status].variant}>{STATUS_CONFIG[trip.status].label}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {trip.driverName || 'No driver'} · {trip.orderCount} orders
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-medium">Rs. {trip.expectedAmount.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">
                    {trip.startDate} {trip.endDate !== trip.startDate && ` - ${trip.endDate}`}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogTitle>Create Trip</DialogTitle>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label>Trip Name *</Label>
              <Input
                value={formData.name}
                onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Colombo Morning Route"
                required
              />
            </div>
            <div>
              <Label>Driver *</Label>
              <Select value={formData.driverId} onValueChange={v => setFormData(p => ({ ...p, driverId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select driver" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.map(d => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.firstName} {d.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Start Date *</Label>
                <Input
                  type="date"
                  value={formData.startDate}
                  onChange={e => setFormData(p => ({ ...p, startDate: e.target.value }))}
                  required
                />
              </div>
              <div>
                <Label>End Date *</Label>
                <Input
                  type="date"
                  value={formData.endDate}
                  onChange={e => setFormData(p => ({ ...p, endDate: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Input
                value={formData.notes || ''}
                onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))}
                placeholder="Optional notes"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Trip'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
