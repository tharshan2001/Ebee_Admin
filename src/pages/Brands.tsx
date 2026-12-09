import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast';
import { Pencil, BadgeCheck } from 'lucide-react'
import { PlusIcon, Trash2Icon, CheckIcon, XIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { brandService, type Brand } from '../services/brandService'

export default function Brands() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)

  const [brands, setBrands] = useState<Brand[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pageSize = 10

  const trimmedName = newName.trim().toLowerCase()
  const duplicateName = trimmedName
    ? brands.find(b => b.name.toLowerCase() === trimmedName)?.name
    : null

  const editTrimmed = editName.trim().toLowerCase()
  const editDuplicate = editTrimmed && editingId
    ? brands.find(b => b.id !== editingId && b.name.toLowerCase() === editTrimmed)?.name
    : null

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

  const filteredBrands = brands.filter(b => {
    if (!search) return true
    return b.name.toLowerCase().includes(search.toLowerCase())
  })

  const totalPages = Math.ceil(filteredBrands.length / pageSize)
  const paginatedBrands = filteredBrands.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const loadBrands = async () => {
    setLoading(true)
    try {
      const data = await brandService.getAll()
      setBrands(data)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      setError(axiosErr.response?.data?.message || 'Failed to load brands')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBrands()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return

    setCreating(true)
    setError(null)
    try {
      await brandService.create(name)
      setNewName('')
      await loadBrands()
      toast.success('Brand created')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to create brand'
      setError(msg)
      toast.error(msg)
    } finally {
      setCreating(false)
    }
  }

  const startEditing = (brand: Brand) => {
    setEditingId(brand.id)
    setEditName(brand.name)
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditName('')
  }

  const handleRename = async (id: string) => {
    const name = editName.trim()
    if (!name) return

    setSavingId(id)
    setError(null)
    try {
      await brandService.update(id, name)
      setEditingId(null)
      setEditName('')
      await loadBrands()
      toast.success('Brand renamed')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to rename brand'
      setError(msg)
      toast.error(msg)
    } finally {
      setSavingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return

    setDeleting(true)
    setError(null)
    try {
      await brandService.delete(deleteTarget.id)
      setDeleteTarget(null)
      await loadBrands()
      toast.success('Brand deleted')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to delete brand'
      setError(msg)
      toast.error(msg)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-5 space-y-4">
        {error && (
          <div className="p-3 bg-destructive/10 text-destructive rounded-xl text-sm border border-destructive/20">
            {error}
          </div>
        )}

        <div className="flex items-end gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search brands..."
              className="pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: undefined })}
            />
          </div>

          <form onSubmit={handleCreate} className="flex items-end gap-3 ml-auto">
            <div className="flex-1 max-w-sm">
              <Input
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Brand name"
                className="h-9 text-sm rounded-xl"
                disabled={creating}
                data-testid="brand-name-input"
              />
              {duplicateName && (
                <p className="text-xs text-destructive mt-1">Brand &#8220;{duplicateName}&#8221; already exists</p>
              )}
            </div>
            <Button type="submit" disabled={creating || !newName.trim() || !!duplicateName} className="h-9 gap-1.5 rounded-xl px-5" data-testid="brand-create-button">
              {creating ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <PlusIcon className="h-3.5 w-3.5" />
              )}
              Create
            </Button>
          </form>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-border/50 shadow-sm rounded-2xl overflow-hidden">
          <CardContent className="p-6">
            <Table>
              <TableHeader>
                <tr className="border-b border-border/50 text-xs text-muted-foreground">
                  <TableHead className="w-[60px] font-medium">#</TableHead>
                  <TableHead className="font-medium">Name</TableHead>
                  <TableHead className="w-[120px] text-right font-medium">Products</TableHead>
                  <TableHead className="text-right w-[160px] font-medium">Actions</TableHead>
                </tr>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={4}><div className="py-8"><Skeleton className="h-8 w-full rounded-lg" /></div></TableCell>
                  </tr>
                ) : filteredBrands.length === 0 ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={4}>
                      <div className="flex flex-col items-center justify-center py-14 text-center">
                        <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
                          <BadgeCheck className="h-7 w-7 text-muted-foreground" />
                        </div>
                        <EmptyState icon={BadgeCheck} title="No brands yet" size="sm" />
                        <p className="text-xs text-muted-foreground mt-1">Create your first brand above</p>
                      </div>
                    </TableCell>
                  </tr>
                ) : (
                  paginatedBrands.map((brand, idx) => (
                    <tr key={brand.id} className="border-b border-border/50 transition-colors hover:bg-muted/30">
                      <TableCell className="text-xs tabular-nums text-muted-foreground">{(currentPage - 1) * pageSize + idx + 1}</TableCell>
                      <TableCell>
                        {editingId === brand.id ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                className="h-8 text-sm max-w-xs rounded-lg bg-background border-border/50"
                                autoFocus
                                onKeyDown={e => {
                                  if (e.key === 'Enter') handleRename(brand.id)
                                  if (e.key === 'Escape') cancelEditing()
                                }}
                              />
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => handleRename(brand.id)}
                                disabled={savingId === brand.id || !editName.trim() || !!editDuplicate}
                                className="size-7 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                {savingId === brand.id ? (
                                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                ) : (
                                  <CheckIcon className="h-3.5 w-3.5" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                onClick={cancelEditing}
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                              >
                                <XIcon className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            {editDuplicate && (
                              <p className="text-xs text-destructive">Brand &ldquo;{editDuplicate}&rdquo; already exists</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm font-medium">{brand.name}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-sm tabular-nums text-muted-foreground">{brand.productCount}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-0.5">
                          {editingId !== brand.id && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => startEditing(brand)}
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setDeleteTarget(brand)}
                                className="size-7 rounded-lg text-muted-foreground hover:text-destructive"
                              >
                                <Trash2Icon className="h-3.5 w-3.5" />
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
            Showing {(currentPage - 1) * pageSize + 1}&ndash;{Math.min(currentPage * pageSize, filteredBrands.length)} of {filteredBrands.length}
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
              const pages: (number | string)[] = [];
              if (totalPages <= 5) {
                for (let i = 1; i <= totalPages; i++) pages.push(i);
              } else {
                pages.push(1);
                if (currentPage > 3) pages.push('...');
                const start = Math.max(2, currentPage - 1);
                const end = Math.min(totalPages - 1, currentPage + 1);
                for (let i = start; i <= end; i++) pages.push(i);
                if (currentPage < totalPages - 2) pages.push('...');
                pages.push(totalPages);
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
              );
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

      <Dialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null) }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Delete brand</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? It will be hidden from product forms, but products that already have it keep it. You can add it again later to bring it back.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3">
            <Button variant="outline" className="rounded-lg" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" className="rounded-lg" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
