import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Pencil, Handshake, Ban, Power } from 'lucide-react'
import { PlusIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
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

  const handleActivate = async (supplier: SupplierResponse) => {
    try {
      await supplierService.activateSupplier(supplier.id)
      toast.success(`${supplier.name} is active again`)
      await loadSuppliers()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't activate supplier")
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-5 space-y-4">
        <div className="flex items-end gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input aria-label="Search suppliers"
              placeholder="Search suppliers..."
              className="pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: undefined })}
            />
          </div>
          <ImportButton type="suppliers" className="h-9 gap-1.5 rounded-xl px-4 ml-auto" />
          <Button onClick={openCreate} className="h-9 gap-1.5 rounded-xl px-5">
            <PlusIcon className="h-3.5 w-3.5" />
            Add Supplier
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <DataTable
            rows={suppliers}
            getRowKey={(supplier) => supplier.id}
            loading={loading}
            empty={
              <EmptyState icon={Handshake} title="No suppliers yet" description="Add your first supplier above" />
            }
            columns={[
              { id: 'c0', header: '#', width: 'w-[50px]', className: 'text-xs tabular-nums text-muted-foreground',
                cell: (supplier, idx) => (
                  <>
                    {(currentPage - 1) * PAGE_SIZE + idx + 1}
                  </>
                ) },
              { id: 'name', header: 'Name',
                cell: (supplier) => (
                  <>
                    <span className="text-sm font-medium">{supplier.name}</span>
                  </>
                ) },
              { id: 'contact', header: 'Contact', className: 'text-sm text-muted-foreground',
                cell: (supplier) => (
                  <>
                    {supplier.contactPerson || '—'}
                  </>
                ) },
              { id: 'phone', header: 'Phone', className: 'text-sm text-muted-foreground',
                cell: (supplier) => (
                  <>
                    {supplier.phone || '—'}
                  </>
                ) },
              { id: 'email', header: 'Email', className: 'text-sm text-muted-foreground',
                cell: (supplier) => (
                  <>
                    {supplier.email || '—'}
                  </>
                ) },
              { id: 'status', header: 'Status', align: 'center', width: 'w-[80px]',
                cell: (supplier) => (
                  <>
                    <Badge variant={supplier.isActive ? 'success' : 'neutral'} className={supplier.isActive ? '' : 'opacity-60'}>
                      {supplier.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </>
                ) },
              { id: 'outstanding', header: 'Outstanding', align: 'right', width: 'w-[130px]', className: (supplier) => `text-sm text-right tabular-nums font-medium ${(supplier.outstandingBalance ?? 0) > 0 ? 'text-destructive' : ''}`,
                cell: (supplier) => (
                  <>
                    {totalFormatted(supplier.outstandingBalance)}
                  </>
                ) },
              { id: 'actions', header: 'Actions', align: 'right', width: 'w-[100px]',
                cell: (supplier) => (
                  <>
                    <div className="flex items-center justify-end gap-0.5">
                      <Button aria-label={`Edit ${supplier.name}`}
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
                        title={supplier.isActive ? 'Deactivate supplier' : 'Activate supplier'}
                        aria-label={`${supplier.isActive ? 'Deactivate' : 'Activate'} ${supplier.name}`}
                        onClick={() => supplier.isActive ? setDeactivateTarget(supplier) : handleActivate(supplier)}
                        className={`size-7 rounded-lg text-muted-foreground ${supplier.isActive ? 'hover:text-destructive' : 'hover:text-foreground'}`}
                      >
                        {supplier.isActive ? <Ban className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </>
                ) },
            ]}
          />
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
              Are you sure you want to deactivate <strong>{deactivateTarget?.name}</strong>? It will no longer appear in purchase order forms. Existing orders keep working, and you can activate it again later.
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
