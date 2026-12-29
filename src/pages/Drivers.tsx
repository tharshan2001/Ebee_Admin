import { useRowGlow } from '@/hooks/useRowGlow'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Truck, IdCard, CheckCircle, Navigation } from 'lucide-react'
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, ExternalLinkIcon, XIcon, UserIcon, UsersIcon, UserXIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { KpiStrip } from '@/components/ui/kpi-strip'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { AVAILABILITY_CONFIG } from '@/components/drivers/driverAvailability'
import { Label } from '@/components/ui/label'
import { driverService, type DriverResponse } from '../services/driverService'

const ITEMS_PER_PAGE = 10


export default function Drivers() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const mode = searchParams.get('mode')

  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [loading, setLoading] = useState(true)

  const [formData, setFormData] = useState({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '' })
  const [submitting, setSubmitting] = useState(false)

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

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const data = await driverService.getAllDrivers()
        setDrivers(data)
      } catch {
        toast.error("Couldn't load drivers")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const glow = useRowGlow(loading ? undefined : drivers)
  useLiveSignal('/topic/drivers', () => {
    driverService.getAllDrivers().then(setDrivers).catch(() => {})
  })

  const buildListParams = () => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (currentPage > 1) p.set('page', String(currentPage))
    return p.toString()
  }

  const handleSearchChange = (value: string) => {
    updateSearchParams({ search: value || undefined, page: undefined })
  }

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const openCreate = () => {
    setFormData({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '' })
    navigate(`/drivers?mode=create&${buildListParams()}`)
  }

  const viewDriver = (driver: DriverResponse) => navigate(`/drivers/${driver.id}`)

  const closeModal = () => {
    navigate(`/drivers?${buildListParams()}`)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (formData.phoneNumber.trim() && !/^0\d{9}$/.test(formData.phoneNumber.trim())) {
      toast.error('Phone must be 10 digits')
      return
    }
    setSubmitting(true)
    try {
      const created = await driverService.createDriver({
        email: formData.email.trim(),
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phoneNumber: formData.phoneNumber.trim() || undefined,
        licenseNumber: formData.licenseNumber.trim() || undefined,
      })
      setDrivers(prev => [...prev, created])
      toast.success('Driver created')
      closeModal()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not create driver.')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredDrivers = drivers.filter(d => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      d.firstName.toLowerCase().includes(q) ||
      d.lastName.toLowerCase().includes(q) ||
      `${d.firstName} ${d.lastName}`.toLowerCase().includes(q) ||
      (d.licenseNumber ?? '').toLowerCase().includes(q)
    )
  })

  const totalPages = Math.ceil(filteredDrivers.length / ITEMS_PER_PAGE)
  const paginatedDrivers = filteredDrivers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

  const showCreateModal = mode === 'create'

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input aria-label="Search drivers"
              type="text"
              placeholder="Search drivers..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Button onClick={openCreate} size="sm" className="gap-1.5 h-8 ml-auto">
            <PlusIcon className="h-3.5 w-3.5" /> Add Driver
          </Button>
        </div>

        <KpiStrip items={[
          { label: 'Total Drivers', value: drivers.length, icon: UsersIcon, tone: 'info' },
          { label: 'Available', value: drivers.filter(d => d.availability === 'AVAILABLE').length, icon: CheckCircle, tone: 'success' },
          { label: 'On Trip', value: drivers.filter(d => d.availability === 'ON_TRIP').length, icon: Truck, tone: 'purple' },
          { label: 'Offline', value: drivers.filter(d => d.availability === 'OFFLINE').length, icon: UserXIcon, tone: 'neutral' },
        ]} />
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <DataTable
            rows={paginatedDrivers.map((driver) => {
          const av = AVAILABILITY_CONFIG[driver.availability] || AVAILABILITY_CONFIG.OFFLINE
          return { driver, av }
        })}
            getRowKey={({ driver }) => driver.id}
            loading={loading}
            rowClassName={({ driver }) => cn('has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50 group', glow(driver.id))}
            empty={
              <EmptyState icon={Navigation} title="No drivers found" size="sm" />
            }
            columns={[
              { id: 'driver', header: 'Driver',
                cell: ({ driver }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-brand-green/20 text-brand-green-deep text-xs font-medium">
                        {driver.firstName?.[0] || 'D'}
                      </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-foreground font-medium">{driver.firstName} {driver.lastName}</p>
                        <p className="text-xs text-muted-foreground">{driver.email}</p>
                      </div>
                    </div>
                  </>
                ) },
              { id: 'license', header: 'License', className: 'tabular-nums',
                cell: ({ driver }) => (
                  <>
                    {driver.licenseNumber}
                  </>
                ) },
              { id: 'availability', header: 'Availability',
                cell: ({ av }) => (
                  <>
                    <Badge variant={av.variant} className="gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${av.dot}`} />
                      {av.label}
                    </Badge>
                  </>
                ) },
              { id: 'action', header: 'Action', align: 'right', width: 'w-16',
                cell: ({ driver }) => (
                  <>
                    <div className="flex items-center justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                      <Button aria-label="Open" variant="ghost" size="icon-sm" onClick={() => viewDriver(driver)}>
                        <ExternalLinkIcon className="size-3.5" />
                      </Button>
                    </div>
                  </>
                ) },
            ]}
          />
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;
            {Math.min(currentPage * ITEMS_PER_PAGE, filteredDrivers.length)} of {filteredDrivers.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1} className="h-8">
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
                  <Button key={page} variant={page === currentPage ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => setPage(page)}>
                    {page}
                  </Button>
                )
              )
            })()}
            <Button variant="outline" size="sm" onClick={() => setPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages} className="h-8">
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={showCreateModal} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle>Create Driver</DialogTitle>
            <Button aria-label="Close" variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <form onSubmit={handleCreate} className="px-6 py-4 space-y-3">
            <section>
              <div className="flex items-center gap-2 mb-2">
                <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">User Account</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="email" className="text-xs text-muted-foreground mb-1 block">Email *</Label>
                  <Input id="email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required placeholder="driver@example.com" className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="phoneNumber" className="text-xs text-muted-foreground mb-1 block">Phone Number</Label>
                   <Input id="phoneNumber" value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} placeholder="0712345678" className="h-7 text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <Label htmlFor="firstName" className="text-xs text-muted-foreground mb-1 block">First Name *</Label>
                  <Input id="firstName" value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} required placeholder="Driver" className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="lastName" className="text-xs text-muted-foreground mb-1 block">Last Name *</Label>
                  <Input id="lastName" value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} required placeholder="One" className="h-7 text-xs" />
                </div>
              </div>
            </section>
            <Separator />
            <section>
              <div className="flex items-center gap-2 mb-2">
                <IdCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">License</span>
              </div>
              <div>
                <Label htmlFor="licenseNumber" className="text-xs text-muted-foreground mb-1 block">License Number</Label>
                <Input id="licenseNumber" value={formData.licenseNumber} onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })} placeholder="B1234567" className="h-7 text-xs" />
              </div>
            </section>
          </form>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button type="button" variant="ghost" onClick={closeModal}>Cancel</Button>
            <Button type="submit" disabled={submitting} onClick={handleCreate}>
              {submitting ? 'Creating...' : 'Create Driver'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  )
}
