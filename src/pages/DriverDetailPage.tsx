import { isServerFailure } from '@/lib/pageLoad'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useEffect, useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Pencil, UserX } from 'lucide-react'
import { ChevronRightIcon, UserIcon } from '@animateicons/react/lucide'
import { IdCard, Route as RouteIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { AVAILABILITY_CONFIG, MANUAL_AVAILABILITY } from '@/components/drivers/driverAvailability'
import { driverService, type DriverResponse } from '../services/driverService'
import { tripService, type TripResponse, type TripStatus } from '../services/tripService'

const day = (s: string | null | undefined) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'
const TRIP_STATUS: Record<TripStatus, { label: string; variant: 'info' | 'warning' | 'success' | 'error' }> = {
  PLANNED: { label: 'Planned', variant: 'info' },
  IN_PROGRESS: { label: 'In progress', variant: 'warning' },
  ADMIN_COMPLETED: { label: 'Confirmed', variant: 'info' },
  DONE: { label: 'Done', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'error' },
}
const SET_LABEL: Record<string, string> = { AVAILABLE: 'Mark available', OFFLINE: 'Go offline', SUSPENDED: 'Suspend' }

/** One labelled value in a details card. */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{label}</dt>
      <dd className="text-sm text-foreground">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  )
}

/** A details card with the standard header row. */
function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ size?: number; className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="type-card-title text-foreground flex items-center gap-1.5"><Icon size={14} className="text-muted-foreground" /> {title}</h3>
      </div>
      <dl className="p-4 grid grid-cols-2 gap-x-6 gap-y-4">{children}</dl>
    </div>
  )
}

export default function DriverDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [driver, setDriver] = useState<DriverResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [trips, setTrips] = useState<TripResponse[]>([])
  const [counts, setCounts] = useState<{ all: number; completed: number; active: TripResponse | null } | null>(null)
  const [suspendOpen, setSuspendOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '' })
  const [saving, setSaving] = useState(false)
  // Goes up when this driver or a trip changes, so both are fetched again.
  const [live, setLive] = useState(0)
  useLiveSignal('/topic/drivers', () => setLive(n => n + 1))
  useLiveSignal('/topic/trips', () => setLive(n => n + 1))

  useEffect(() => {
    if (!id) return
    let cancelled = false
    driverService.getDriverById(id)
      .then(d => { if (!cancelled) setDriver(d) })
      .catch((err: unknown) => {
        if (cancelled || isServerFailure(err)) return
        toast.error("Couldn't load driver")
        navigate('/drivers', { replace: true })
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    Promise.all([
      tripService.getTripsPaginated({ driverId: id, page: 0, size: 5, sort: 'createdAt,desc' }),
      tripService.getTripsPaginated({ driverId: id, status: 'DONE', page: 0, size: 1 }),
      tripService.getTripsPaginated({ driverId: id, status: 'IN_PROGRESS', page: 0, size: 1 }),
    ]).then(([recent, completed, active]) => {
      if (cancelled) return
      setTrips(recent.content)
      setCounts({ all: recent.totalElements, completed: completed.totalElements, active: active.content[0] ?? null })
    }).catch(() => { if (!cancelled) toast.error("Couldn't load this driver's trips") })
    return () => { cancelled = true }
  }, [id, navigate, live])

  const setAvailability = async (availability: DriverResponse['availability']) => {
    if (!driver) return
    try {
      setDriver(await driverService.updateAvailability(driver.id, availability))
      toast.success(`${driver.firstName} is now ${AVAILABILITY_CONFIG[availability]?.label.toLowerCase() ?? availability.toLowerCase()}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't change availability")
    }
  }

  const openEdit = () => {
    if (!driver) return
    setForm({ email: driver.email, firstName: driver.firstName, lastName: driver.lastName, phoneNumber: driver.userPhone || '', licenseNumber: driver.licenseNumber || '' })
    setEditOpen(true)
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!driver || saving) return
    setSaving(true)
    try {
      setDriver(await driverService.updateDriver(driver.id, {
        email: form.email, firstName: form.firstName, lastName: form.lastName,
        phoneNumber: form.phoneNumber || undefined, licenseNumber: form.licenseNumber || undefined,
      }))
      setEditOpen(false)
      toast.success('Driver updated')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update driver")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-2 shrink-0">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex-1 space-y-3"><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-48 w-full rounded-xl" /></div>
      </div>
    )
  }
  if (!driver) return null

  const av = AVAILABILITY_CONFIG[driver.availability] ?? AVAILABILITY_CONFIG.OFFLINE
  const name = `${driver.firstName} ${driver.lastName}`

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/drivers')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to drivers">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="type-page-title text-foreground truncate">{name}</h2>
              <Badge variant={av.variant} className="gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${av.dot}`} />{av.label}</Badge>
              {!driver.isActive && <Badge variant="error">Inactive</Badge>}
            </div>
            <p className="text-xs"><span className="text-muted-foreground">Licence: </span><span className="text-foreground font-medium">{driver.licenseNumber || '—'}</span></p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={openEdit}><Pencil size={14} /> Edit</Button>
          {MANUAL_AVAILABILITY.filter(a => a !== driver.availability).map(a => a === 'SUSPENDED' ? (
            <Button key={a} variant="outline" size="sm" className="h-8 gap-1.5 rounded-md text-destructive hover:text-destructive" onClick={() => setSuspendOpen(true)}>
              <UserX size={14} /> {SET_LABEL[a]}
            </Button>
          ) : (
            <Button key={a} variant="outline" size="sm" className="h-8 rounded-md" onClick={() => setAvailability(a)}>{SET_LABEL[a]}</Button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 pb-6">
        <div className="grid grid-cols-4 gap-3 bg-card border border-border rounded-xl p-4" data-testid="driver-summary">
          <div className="flex flex-col border-r border-border pr-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Status</span>
            <span className="text-lg font-semibold text-foreground">{av.label}</span>
            <span className="text-xs text-muted-foreground">{counts?.active ? `On ${counts.active.name}` : 'No trip in progress'}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Trips</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{counts?.all ?? '—'}</span>
            <Link to={`/trips?driverId=${driver.id}`} className="text-xs text-primary hover:underline underline-offset-2">See all trips</Link>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Completed trips</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{counts?.completed ?? '—'}</span>
          </div>
          <div className="flex flex-col pl-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Joined</span>
            <span className="text-lg font-semibold text-foreground">{day(driver.createdAt)}</span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5 items-start">
          <div className="col-span-7 flex flex-col gap-5">
            <Section icon={UserIcon} title="Contact">
              <Field label="First name">{driver.firstName}</Field>
              <Field label="Last name">{driver.lastName}</Field>
              <Field label="Email">{driver.email}</Field>
              <Field label="Phone">{driver.userPhone}</Field>
            </Section>
          </div>
          <div className="col-span-5 flex flex-col gap-5">
            <Section icon={IdCard} title="Licence">
              <Field label="Licence number">{driver.licenseNumber}</Field>
              <Field label="Account">{driver.isActive ? 'Active' : 'Inactive'}</Field>
            </Section>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="type-card-title text-foreground flex items-center gap-1.5"><RouteIcon size={14} className="text-muted-foreground" /> Recent trips</h3>
          </div>
          {trips.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No trips yet.</p>
          ) : (
            <DataTable
            rows={trips}
            getRowKey={(t) => t.id}
            onRowClick={(t) => navigate(`/trips/${t.id}`)}
            columns={[
              { id: 'trip', header: 'Trip', className: 'font-medium',
                cell: (t) => (
                  <>
                    {t.name}
                  </>
                ) },
              { id: 'dates', header: 'Dates', className: 'text-muted-foreground',
                cell: (t) => (
                  <>
                    {day(t.startDate)}{t.endDate !== t.startDate ? ` – ${day(t.endDate)}` : ''}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (t) => (
                  <>
                    <Badge variant={TRIP_STATUS[t.status].variant}>{TRIP_STATUS[t.status].label}</Badge>
                  </>
                ) },
              { id: 'delivered', header: 'Delivered', align: 'right', className: 'tabular-nums',
                cell: (t) => (
                  <>
                    {t.deliveredOrderCount} of {t.orderCount}
                  </>
                ) },
            ]}
          />
          )}
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit driver</DialogTitle>
            <DialogDescription>{name}</DialogDescription>
          </DialogHeader>
          <form id="driver-edit-form" onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="drv-first" className="text-xs text-muted-foreground">First name</Label>
                <Input id="drv-first" value={form.firstName} onChange={e => setForm(p => ({ ...p, firstName: e.target.value }))} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="drv-last" className="text-xs text-muted-foreground">Last name</Label>
                <Input id="drv-last" value={form.lastName} onChange={e => setForm(p => ({ ...p, lastName: e.target.value }))} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="drv-email" className="text-xs text-muted-foreground">Email</Label>
              <Input id="drv-email" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="drv-phone" className="text-xs text-muted-foreground">Phone</Label>
                <Input id="drv-phone" value={form.phoneNumber} onChange={e => setForm(p => ({ ...p, phoneNumber: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="drv-licence" className="text-xs text-muted-foreground">Licence number</Label>
                <Input id="drv-licence" value={form.licenseNumber} onChange={e => setForm(p => ({ ...p, licenseNumber: e.target.value }))} />
              </div>
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" form="driver-edit-form" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={suspendOpen} onOpenChange={setSuspendOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend this driver?</AlertDialogTitle>
            <AlertDialogDescription>{name} won't be offered new trips until you mark them available again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { setSuspendOpen(false); setAvailability('SUSPENDED') }}>Suspend</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
