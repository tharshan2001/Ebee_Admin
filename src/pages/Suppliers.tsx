import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Pencil, Handshake, Ban } from 'lucide-react'
import { PlusIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon, XIcon, CheckIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { supplierService, type SupplierResponse, type CreateSupplierRequest } from '../services/supplierService'
import { ImportButton } from '@/components/import/ImportButton'

const PAGE_SIZE = 10

const emptyForm: CreateSupplierRequest = { name: '', addressLine1: '', city: '' }

export default function Suppliers() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)

  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([])
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<CreateSupplierRequest>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const [deactivateTarget, setDeactivateTarget] = useState<SupplierResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)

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

  const totalFormatted = (amount: number | null | undefined) =>
    amount != null
      ? `LKR ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'LKR 0.00'

  const loadSuppliers = useCallback(async () => {
    setLoading(true)
    try {
      const pageData = await supplierService.getAllSuppliers({
        page: currentPage - 1,
        size: PAGE_SIZE,
        search: search || undefined,
      })
      setSuppliers(pageData.content)
      setTotalElements(pageData.totalElements)
      setTotalPages(pageData.totalPages)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't load suppliers")
    } finally {
      setLoading(false)
    }
  }, [currentPage, search])

  useEffect(() => {
    loadSuppliers()
  }, [loadSuppliers])

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!form.name.trim()) errors.name = 'Name is required'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setFormErrors({})
    setDialogOpen(true)
  }

  const openEdit = (supplier: SupplierResponse) => {
    setEditingId(supplier.id)
    setForm({
      name: supplier.name,
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      addressLine1: supplier.addressLine1 || '',
      addressLine2: supplier.addressLine2 || '',
      city: supplier.city || '',
      postalCode: supplier.postalCode || '',
      district: supplier.district || '',
      country: supplier.country || '',
    })
    setFormErrors({})
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!validateForm()) return
    setSaving(true)
    try {
      if (editingId) {
        await supplierService.updateSupplier(editingId, form)
        toast.success('Supplier updated')
      } else {
        await supplierService.createSupplier(form)
        toast.success('Supplier created')
      }
      setDialogOpen(false)
      if (currentPage !== 1) setPage(1)
      await loadSuppliers()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't save supplier")
    } finally {
      setSaving(false)
    }
  }

  const handleDeactivate = async () => {
    if (!deactivateTarget) return
    setDeactivating(true)
    try {
      await supplierService.deactivateSupplier(deactivateTarget.id)
      setDeactivateTarget(null)
      toast.success('Supplier deactivated')
      await loadSuppliers()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't deactivate supplier")
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-5 space-y-4">
        <div className="flex items-end gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search suppliers..."
              className="pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: undefined })}
            />
          </div>
          <ImportButton types={['suppliers']} title="Import suppliers" onImported={loadSuppliers} className="h-9 gap-1.5 rounded-xl px-4 ml-auto" />
          <Button onClick={openCreate} className="h-9 gap-1.5 rounded-xl px-5">
            <PlusIcon className="h-3.5 w-3.5" />
            Add Supplier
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
                  <TableHead className="font-medium">Name</TableHead>
                  <TableHead className="font-medium">Contact</TableHead>
                  <TableHead className="font-medium">Phone</TableHead>
                  <TableHead className="font-medium">Email</TableHead>
                  <TableHead className="w-[80px] font-medium text-center">Status</TableHead>
                  <TableHead className="w-[130px] font-medium text-right">Outstanding</TableHead>
                  <TableHead className="text-right w-[100px] font-medium">Actions</TableHead>
                </tr>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={8}><div className="py-8"><Skeleton className="h-8 w-full rounded-lg" /></div></TableCell>
                  </tr>
                ) : suppliers.length === 0 ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={8}>
                      <div className="flex flex-col items-center justify-center py-14 text-center">
                        <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
                          <Handshake className="h-7 w-7 text-muted-foreground" />
                        </div>
                        <EmptyState icon={Handshake} title="No suppliers yet" size="sm" />
                        <p className="text-xs text-muted-foreground mt-1">Add your first supplier above</p>
                      </div>
                    </TableCell>
                  </tr>
                ) : (
                  suppliers.map((supplier, idx) => (
                    <tr key={supplier.id} className="border-b border-border/50 transition-colors hover:bg-muted/30">
                      <TableCell className="text-xs tabular-nums text-muted-foreground">{(currentPage - 1) * PAGE_SIZE + idx + 1}</TableCell>
                      <TableCell><span className="text-sm font-medium">{supplier.name}</span></TableCell>
                      <TableCell className="text-sm text-muted-foreground">{supplier.contactPerson || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{supplier.phone || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{supplier.email || '—'}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={supplier.isActive ? 'success' : 'neutral'} className={supplier.isActive ? '' : 'opacity-60'}>
                          {supplier.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-sm text-right tabular-nums font-medium ${(supplier.outstandingBalance ?? 0) > 0 ? 'text-destructive' : ''}`}>
                        {totalFormatted(supplier.outstandingBalance)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-0.5">
                          {supplier.isActive && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => openEdit(supplier)}
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setDeactivateTarget(supplier)}
                                className="size-7 rounded-lg text-muted-foreground hover:text-destructive"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Supplier' : 'Add Supplier'}</DialogTitle>
            <DialogDescription>
              {editingId ? 'Update supplier details below.' : 'Fill in the details to add a new supplier.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">Name *</label>
              <Input
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                className="h-9 text-sm"
                placeholder="Supplier name"
              />
              {formErrors.name && <p className="text-xs text-destructive mt-1">{formErrors.name}</p>}
            </div>
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">Contact Person</label>
              <Input
                value={form.contactPerson || ''}
                onChange={e => setForm(p => ({ ...p, contactPerson: e.target.value }))}
                className="h-9 text-sm"
                placeholder="Contact person name"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Phone</label>
                <Input
                  value={form.phone || ''}
                  onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="Phone number"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Email</label>
                <Input
                  value={form.email || ''}
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="Email address"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Address Line 1 *</label>
                <Input
                  value={form.addressLine1 || ''}
                  onChange={e => setForm(p => ({ ...p, addressLine1: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="123 Main Street"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Address Line 2</label>
                <Input
                  value={form.addressLine2 || ''}
                  onChange={e => setForm(p => ({ ...p, addressLine2: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="Near bus stand"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">City *</label>
                <Input
                  value={form.city || ''}
                  onChange={e => setForm(p => ({ ...p, city: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="Jaffna"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">District</label>
                <Select value={form.district || ''} onValueChange={(value) => setForm(p => ({ ...p, district: value || '' }))}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Select District" />
                  </SelectTrigger>
                  <SelectContent>
                    {[{ value: 'Jaffna', label: 'Jaffna (JF)' },
                      { value: 'Kilinochchi', label: 'Kilinochchi (KN)' },
                      { value: 'Mannar', label: 'Mannar (MN)' },
                      { value: 'Mullaitivu', label: 'Mullaitivu (ML)' },
                      { value: 'Vavuniya', label: 'Vavuniya (VN)' },
                      { value: 'Trincomalee', label: 'Trincomalee (TM)' },
                      { value: 'Batticaloa', label: 'Batticaloa (BC)' },
                      { value: 'Ampara', label: 'Ampara (AP)' },
                    ].map(d => (
                      <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Postal Code</label>
                <Input
                  value={form.postalCode || ''}
                  onChange={e => setForm(p => ({ ...p, postalCode: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="40000"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Country</label>
                <Input
                  value={form.country || ''}
                  onChange={e => setForm(p => ({ ...p, country: e.target.value }))}
                  className="h-9 text-sm"
                  placeholder="Sri Lanka"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button className="rounded-lg" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deactivateTarget} onOpenChange={open => { if (!open) setDeactivateTarget(null) }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Deactivate Supplier</DialogTitle>
            <DialogDescription>
              Are you sure you want to deactivate <strong>{deactivateTarget?.name}</strong>? It will no longer appear in purchase order forms. Existing orders referencing it will continue to work.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setDeactivateTarget(null)}>Cancel</Button>
            <Button variant="destructive" className="rounded-lg" onClick={handleDeactivate} disabled={deactivating}>
              {deactivating ? 'Deactivating...' : 'Deactivate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
