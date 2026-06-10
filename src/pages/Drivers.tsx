import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Truck, Search, ChevronLeft, ChevronRight, Plus, ExternalLink, X, User, IdCard, Circle, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { driverService, type DriverResponse } from '../services/driverService'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'

const ITEMS_PER_PAGE = 10

const AVAILABILITY_CONFIG: Record<string, { label: string; className: string; dot: string }> = {
  AVAILABLE: { label: 'Available', className: 'border-emerald-200 text-emerald-600', dot: 'bg-emerald-500' },
  ON_TRIP: { label: 'On Trip', className: 'border-blue-200 text-blue-600', dot: 'bg-blue-500' },
  OFFLINE: { label: 'Offline', className: 'border-gray-200 text-gray-600', dot: 'bg-gray-400' },
  SUSPENDED: { label: 'Suspended', className: 'border-destructive/30 text-destructive', dot: 'bg-destructive' },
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

  const [formData, setFormData] = useState({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '', contactNumber: '' })
  const [editForm, setEditForm] = useState({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '', contactNumber: '' })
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
        toast.error('Failed to load drivers')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  useEffect(() => {
    if (driverIdParam) {
      driverService.getDriverById(driverIdParam).then(setSelectedDriver).catch(() => setSelectedDriver(null))
    } else {
      setSelectedDriver(null)
    }
  }, [driverIdParam])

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
    setFormData({ email: '', firstName: '', lastName: '', phoneNumber: '', licenseNumber: '', contactNumber: '' })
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
      phoneNumber: selectedDriver.phoneNumber,
      licenseNumber: selectedDriver.licenseNumber,
      contactNumber: selectedDriver.contactNumber,
    })
    navigate(`/drivers?mode=edit&driverId=${selectedDriver.id}&${buildListParams()}`)
  }

  const closeModal = () => {
    navigate(`/drivers?${buildListParams()}`)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      const created = await driverService.createDriver({
        email: formData.email.trim(),
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phoneNumber: formData.phoneNumber.trim() || undefined,
        licenseNumber: formData.licenseNumber.trim() || undefined,
        contactNumber: formData.contactNumber.trim() || undefined,
      })
      setDrivers(prev => [...prev, created])
      toast.success('Driver created')
      closeModal()
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create driver')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDriver || submitting) return
    setSubmitting(true)
    try {
      const updated = await driverService.updateDriver(selectedDriver.id, {
        email: editForm.email.trim() || undefined,
        firstName: editForm.firstName.trim() || undefined,
        lastName: editForm.lastName.trim() || undefined,
        phoneNumber: editForm.phoneNumber.trim() || undefined,
        licenseNumber: editForm.licenseNumber.trim() || undefined,
        contactNumber: editForm.contactNumber.trim() || undefined,
      })
      setDrivers(prev => prev.map(d => d.id === updated.id ? updated : d))
      setSelectedDriver(updated)
      toast.success('Driver updated')
      closeModal()
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update driver')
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
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update availability')
    }
  }

  const filteredDrivers = drivers.filter(d => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      d.firstName.toLowerCase().includes(q) ||
      d.lastName.toLowerCase().includes(q) ||
      `${d.firstName} ${d.lastName}`.toLowerCase().includes(q) ||
      d.licenseNumber.toLowerCase().includes(q) ||
      d.contactNumber.toLowerCase().includes(q)
    )
  })

  const totalPages = Math.ceil(filteredDrivers.length / ITEMS_PER_PAGE)
  const paginatedDrivers = filteredDrivers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

  const stats = [
    { label: 'Total Drivers', count: drivers.length, icon: Truck, color: 'text-foreground', bg: 'bg-surface' },
    { label: 'Available', count: drivers.filter(d => d.availability === 'AVAILABLE').length, icon: Circle, color: 'text-emerald-600', bg: 'bg-emerald-600/10' },
    { label: 'On Trip', count: drivers.filter(d => d.availability === 'ON_TRIP').length, icon: Truck, color: 'text-blue-600', bg: 'bg-blue-600/10' },
    { label: 'Offline', count: drivers.filter(d => d.availability === 'OFFLINE').length, icon: User, color: 'text-gray-600', bg: 'bg-gray-600/10' },
  ]

  const showCreateModal = mode === 'create'
  const showViewDialog = mode === 'view' && !!selectedDriver
  const showEditModal = mode === 'edit' && !!selectedDriver

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search drivers..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Button onClick={openCreate} size="sm" className="gap-1.5 h-8 ml-auto">
            <Plus className="h-3.5 w-3.5" /> Add Driver
          </Button>
        </div>

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {stats.map(s => (
            <motion.div key={s.label} variants={staggerItem}><Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`rounded-lg ${s.bg} p-2`}>
                  <s.icon className={`h-5 w-5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">{s.count}</p>
                </div>
              </CardContent>
            </Card></motion.div>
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
                  <TableHead>Contact</TableHead>
                  <TableHead>Availability</TableHead>
                  <TableHead className="text-right w-16">Action</TableHead>
                </TableRow>
              </TableHeader>
              <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                {loading ? (
                  <motion.tr variants={staggerItem}>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">Loading drivers...</TableCell>
                  </motion.tr>
                ) : paginatedDrivers.length === 0 ? (
                  <motion.tr variants={staggerItem}>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No drivers found</TableCell>
                  </motion.tr>
                ) : paginatedDrivers.map((driver) => {
                  const av = AVAILABILITY_CONFIG[driver.availability] || AVAILABILITY_CONFIG.OFFLINE
                  return (
                    <motion.tr key={driver.id} variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50 group">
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
                      <TableCell>{driver.contactNumber}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`gap-1.5 ${av.className}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${av.dot}`} />
                          {av.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon-sm" onClick={() => viewDriver(driver)}>
                            <ExternalLink className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                  )
                })}
              </motion.tbody>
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
              <ChevronLeft className="size-4" /> Previous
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
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={showCreateModal} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-base">Create Driver</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <form onSubmit={handleCreate} className="px-6 py-4 space-y-3">
            <section>
              <div className="flex items-center gap-2 mb-2">
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">User Account</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="email" className="text-[11px] text-muted-foreground mb-1 block">Email *</Label>
                  <Input id="email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required placeholder="driver@example.com" className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="phoneNumber" className="text-[11px] text-muted-foreground mb-1 block">Phone Number</Label>
                  <Input id="phoneNumber" value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} placeholder="+94771234567" className="h-7 text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <Label htmlFor="firstName" className="text-[11px] text-muted-foreground mb-1 block">First Name *</Label>
                  <Input id="firstName" value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} required placeholder="Driver" className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="lastName" className="text-[11px] text-muted-foreground mb-1 block">Last Name *</Label>
                  <Input id="lastName" value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} required placeholder="One" className="h-7 text-xs" />
                </div>
              </div>
            </section>
            <Separator />
            <section>
              <div className="flex items-center gap-2 mb-2">
                <IdCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">License & Contact</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="licenseNumber" className="text-[11px] text-muted-foreground mb-1 block">License Number</Label>
                  <Input id="licenseNumber" value={formData.licenseNumber} onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })} placeholder="B1234567" className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="contactNumber" className="text-[11px] text-muted-foreground mb-1 block">Contact Number</Label>
                  <Input id="contactNumber" value={formData.contactNumber} onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })} placeholder="+94771234567" className="h-7 text-xs" />
                </div>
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
              <X className="h-4 w-4" />
            </Button>
          </div>
          {selectedDriver && (
            <div className="px-6 py-4 space-y-3">
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Driver Information</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">First Name</p>
                    <p className="text-xs font-medium">{selectedDriver.firstName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Last Name</p>
                    <p className="text-xs font-medium">{selectedDriver.lastName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Email</p>
                    <p className="text-xs font-medium">{selectedDriver.email}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Phone</p>
                    <p className="text-xs font-medium">{selectedDriver.phoneNumber || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Status</p>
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
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">License & Contact</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">License Number</p>
                    <p className="text-xs font-medium tabular-nums">{selectedDriver.licenseNumber}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Contact Number</p>
                    <p className="text-xs font-medium">{selectedDriver.contactNumber}</p>
                  </div>
                </div>
              </section>
              <Separator />
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Availability</span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className={`gap-1.5 ${AVAILABILITY_CONFIG[selectedDriver.availability]?.className}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${AVAILABILITY_CONFIG[selectedDriver.availability]?.dot}`} />
                    {AVAILABILITY_CONFIG[selectedDriver.availability]?.label || selectedDriver.availability}
                  </Badge>
                  <div className="flex gap-1">
                    {['AVAILABLE', 'OFFLINE', 'SUSPENDED'].filter(a => a !== selectedDriver.availability).map(av => (
                      <Button key={av} variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => handleAvailabilityChange(selectedDriver.id, av as DriverResponse['availability'])}>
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
              <X className="h-4 w-4" />
            </Button>
          </div>
          <form onSubmit={handleUpdate} className="px-6 py-4 space-y-3">
            <section>
              <div className="flex items-center gap-2 mb-2">
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">User Account</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="edit-email" className="text-[11px] text-muted-foreground mb-1 block">Email</Label>
                  <Input id="edit-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="edit-phoneNumber" className="text-[11px] text-muted-foreground mb-1 block">Phone Number</Label>
                  <Input id="edit-phoneNumber" value={editForm.phoneNumber} onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })} className="h-7 text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <Label htmlFor="edit-firstName" className="text-[11px] text-muted-foreground mb-1 block">First Name</Label>
                  <Input id="edit-firstName" value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="edit-lastName" className="text-[11px] text-muted-foreground mb-1 block">Last Name</Label>
                  <Input id="edit-lastName" value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} className="h-7 text-xs" />
                </div>
              </div>
            </section>
            <Separator />
            <section>
              <div className="flex items-center gap-2 mb-2">
                <IdCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">License & Contact</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="edit-licenseNumber" className="text-[11px] text-muted-foreground mb-1 block">License Number</Label>
                  <Input id="edit-licenseNumber" value={editForm.licenseNumber} onChange={(e) => setEditForm({ ...editForm, licenseNumber: e.target.value })} className="h-7 text-xs" />
                </div>
                <div>
                  <Label htmlFor="edit-contactNumber" className="text-[11px] text-muted-foreground mb-1 block">Contact Number</Label>
                  <Input id="edit-contactNumber" value={editForm.contactNumber} onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })} className="h-7 text-xs" />
                </div>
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
