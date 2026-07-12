import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Truck, IdCard, CheckCircle, Pencil, Navigation } from 'lucide-react'
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, ExternalLinkIcon, XIcon, UserIcon, UsersIcon, UserXIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { driverService, type DriverResponse } from '../services/driverService'
import { motion } from 'motion/react'
import { SkeletonTable } from '@/components/ui/skeleton'
import { staggerContainer } from '../lib/animation'

const ITEMS_PER_PAGE = 10

const AVAILABILITY_CONFIG: Record<string, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral"; dot: string }> = {
  AVAILABLE: { label: 'Available', variant: 'success', dot: 'bg-emerald-500' },
  ON_TRIP: { label: 'On Trip', variant: 'info', dot: 'bg-blue-500' },
  OFFLINE: { label: 'Offline', variant: 'neutral', dot: 'bg-gray-400' },
  SUSPENDED: { label: 'Suspended', variant: 'error', dot: 'bg-destructive' },
}

export default function Drivers() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const mode = searchParams.get('mode')
  const driverIdParam = searchParams.get('driverId')

  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDriver, setSelectedDriver] = useState<DriverResponse | null>(null)

  const [formData, setFormData] = useState({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '' })
  const [editForm, setEditForm] = useState({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '' })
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
        toast.error('Could not load drivers.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  useEffect(() => {
    if (driverIdParam && mode && mode !== 'create') {
      driverService.getDriverById(driverIdParam).then(setSelectedDriver).catch(() => setSelectedDriver(null))
    } else {
      setSelectedDriver(null) // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, [driverIdParam, mode])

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

  const viewDriver = (driver: DriverResponse) => {
    navigate(`/drivers?mode=view&driverId=${driver.id}&${buildListParams()}`)
  }

  const openEdit = () => {
    if (!selectedDriver) return
    setEditForm({
      email: selectedDriver.email,
      firstName: selectedDriver.firstName,
      lastName: selectedDriver.lastName,
      phoneNumber: selectedDriver.userPhone,
      licenseNumber: selectedDriver.licenseNumber,
    })
    navigate(`/drivers?mode=edit&driverId=${selectedDriver.id}&${buildListParams()}`)
  }

  const closeModal = () => {
    navigate(`/drivers?${buildListParams()}`)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (formData.phoneNumber.trim() && !/^0\d{9}$/.test(formData.phoneNumber.trim())) {
      toast.error('Phone number must be 10 digits starting with 0')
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

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDriver || submitting) return
    if (editForm.phoneNumber.trim() && !/^0\d{9}$/.test(editForm.phoneNumber.trim())) {
      toast.error('Phone number must be 10 digits starting with 0')
      return
    }
    setSubmitting(true)
    try {
      const updated = await driverService.updateDriver(selectedDriver.id, {
        email: editForm.email.trim() || undefined,
        firstName: editForm.firstName.trim() || undefined,
        lastName: editForm.lastName.trim() || undefined,
        phoneNumber: editForm.phoneNumber.trim() || undefined,
        licenseNumber: editForm.licenseNumber.trim() || undefined,
      })
      setDrivers(prev => prev.map(d => d.id === updated.id ? updated : d))
      setSelectedDriver(updated)
      toast.success('Driver updated')
      closeModal()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not update driver.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAvailabilityChange = async (driverId: string, availability: DriverResponse['availability']) => {
    try {
      const updated = await driverService.updateAvailability(driverId, availability)
      setDrivers(prev => prev.map(d => d.id === updated.id ? updated : d))
      setSelectedDriver(updated)
      toast.success(`Availability set to ${availability}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not update availability.')
    }
  }

  const filteredDrivers = drivers.filter(d => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      d.firstName.toLowerCase().includes(q) ||
      d.lastName.toLowerCase().includes(q) ||
      `${d.firstName} ${d.lastName}`.toLowerCase().includes(q) ||
      d.licenseNumber.toLowerCase().includes(q)
    )
  })

  const totalPages = Math.ceil(filteredDrivers.length / ITEMS_PER_PAGE)
  const paginatedDrivers = filteredDrivers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

  const stats = [
    { label: 'Total Drivers', count: drivers.length, icon: () => <KpiSquircleIcon icon={UsersIcon} gradient="from-blue-400 to-blue-600" /> },
    { label: 'Available', count: drivers.filter(d => d.availability === 'AVAILABLE').length, icon: () => <KpiSquircleIcon icon={CheckCircle} gradient="from-emerald-400 to-emerald-600" /> },
    { label: 'On Trip', count: drivers.filter(d => d.availability === 'ON_TRIP').length, icon: () => <KpiSquircleIcon icon={Truck} gradient="from-blue-400 to-blue-600" /> },
    { label: 'Offline', count: drivers.filter(d => d.availability === 'OFFLINE').length, icon: () => <KpiSquircleIcon icon={UserXIcon} gradient="from-orange-400 to-orange-600" /> },
  ]

  const showCreateModal = mode === 'create'
  const showViewDialog = mode === 'view' && !!selectedDriver
  const showEditModal = mode === 'edit' && !!selectedDriver

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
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

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {stats.map(s => (
            <motion.div key={s.label}>
              <MetricCard icon={s.icon} variant="squircle" label={s.label} value={s.count} />
            </motion.div>
          ))}
        </motion.div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Driver</TableHead>
                  <TableHead>License</TableHead>
                  <TableHead>Availability</TableHead>
                  <TableHead className="text-right w-16">Action</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <tr>
                    <TableCell colSpan={4}><SkeletonTable rows={8} /></TableCell>
                  </tr>
                ) : paginatedDrivers.length === 0 ? (
                  <tr>
                    <TableCell colSpan={4}><EmptyState icon={Navigation} title="No drivers found" size="sm" /></TableCell>
                  </tr>
                ) : paginatedDrivers.map((driver) => {
                  const av = AVAILABILITY_CONFIG[driver.availability] || AVAILABILITY_CONFIG.OFFLINE
                  return (
                    <tr key={driver.id} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50 group">
                      <TableCell>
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
                      </TableCell>
                      <TableCell className="tabular-nums">{driver.licenseNumber}</TableCell>
                      <TableCell>
                        <Badge variant={av.variant} className="gap-1.5">
                          <span className={`h-1.5 w-1.5 rounded-full ${av.dot}`} />
                          {av.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon-sm" onClick={() => viewDriver(driver)}>
                            <ExternalLinkIcon className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
          </CardContent>
        </Card>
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
            <DialogTitle className="text-base">Create Driver</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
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

      <Dialog open={showViewDialog} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">{selectedDriver?.firstName} {selectedDriver?.lastName}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">{selectedDriver?.email}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          {selectedDriver && (
            <div className="px-6 py-4 space-y-3">
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Driver Information</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">First Name</p>
                    <p className="text-xs font-medium">{selectedDriver.firstName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Last Name</p>
                    <p className="text-xs font-medium">{selectedDriver.lastName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="text-xs font-medium">{selectedDriver.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Phone</p>
                    <p className="text-xs font-medium">{selectedDriver.userPhone || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <Badge variant="outline" className={selectedDriver.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}>
                      {selectedDriver.isActive ? 'Active' : 'Inactive'}
                    </Badge>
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
                  <p className="text-xs text-muted-foreground">License Number</p>
                  <p className="text-xs font-medium tabular-nums">{selectedDriver.licenseNumber}</p>
                </div>
              </section>
              <Separator />
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Availability</span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={AVAILABILITY_CONFIG[selectedDriver.availability]?.variant || 'neutral'} className="gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${AVAILABILITY_CONFIG[selectedDriver.availability]?.dot}`} />
                    {AVAILABILITY_CONFIG[selectedDriver.availability]?.label || selectedDriver.availability}
                  </Badge>
                  <div className="flex gap-1">
                    {['AVAILABLE', 'OFFLINE', 'SUSPENDED'].filter(a => a !== selectedDriver.availability).map(av => (
                      <Button key={av} variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleAvailabilityChange(selectedDriver.id, av as DriverResponse['availability'])}>
                        Set {AVAILABILITY_CONFIG[av]?.label || av}
                      </Button>
                    ))}
                  </div>
                </div>
              </section>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={openEdit}><Pencil className="size-3.5 mr-1" /> Edit</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showEditModal} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-base">Edit Driver</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <form onSubmit={handleUpdate} className="px-6 py-4 space-y-3">
            <section>
              <div className="flex items-center gap-2 mb-2">
                <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">User Account</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="edit-email" className="text-xs text-muted-foreground mb-1 block">Email</Label>
                  <Input id="edit-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="edit-phoneNumber" className="text-xs text-muted-foreground mb-1 block">Phone Number</Label>
                  <Input id="edit-phoneNumber" value={editForm.phoneNumber} onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })} className="h-7 text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <Label htmlFor="edit-firstName" className="text-xs text-muted-foreground mb-1 block">First Name</Label>
                  <Input id="edit-firstName" value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="edit-lastName" className="text-xs text-muted-foreground mb-1 block">Last Name</Label>
                  <Input id="edit-lastName" value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} className="h-7 text-xs" />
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
                <Label htmlFor="edit-licenseNumber" className="text-xs text-muted-foreground mb-1 block">License Number</Label>
                <Input id="edit-licenseNumber" value={editForm.licenseNumber} onChange={(e) => setEditForm({ ...editForm, licenseNumber: e.target.value })} className="h-7 text-xs" />
              </div>
            </section>
          </form>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button type="button" variant="ghost" onClick={closeModal}>Cancel</Button>
            <Button type="submit" disabled={submitting} onClick={handleUpdate}>
              {submitting ? 'Updating...' : 'Update Driver'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
