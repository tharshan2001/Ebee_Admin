import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast';
import { Textarea } from '@/components/ui/textarea';
import { Pencil, Tags } from 'lucide-react'
import { PlusIcon, Trash2Icon, CheckIcon, XIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { categoryService, type Category } from '../services/categoryService'

export default function Categories() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)

  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [subTarget, setSubTarget] = useState<Category | null>(null)
  const [subText, setSubText] = useState('')
  const [savingSubs, setSavingSubs] = useState(false)
  const pageSize = 10

  const trimmedName = newName.trim().toLowerCase()
  const duplicateName = trimmedName
    ? categories.find(c => c.name.toLowerCase() === trimmedName)?.name
    : null

  const editTrimmed = editName.trim().toLowerCase()
  const editDuplicate = editTrimmed && editingId
    ? categories.find(c => c.id !== editingId && c.name.toLowerCase() === editTrimmed)?.name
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

  const filteredCategories = categories.filter(c => {
    if (!search) return true
    return c.name.toLowerCase().includes(search.toLowerCase())
  })

  const totalPages = Math.ceil(filteredCategories.length / pageSize)
  const paginatedCategories = filteredCategories.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const loadCategories = async () => {
    setLoading(true)
    try {
      const data = await categoryService.getAll()
      setCategories(data)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      setError(axiosErr.response?.data?.message || 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCategories() // eslint-disable-line react-hooks/set-state-in-effect
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return

    setCreating(true)
    setError(null)
    try {
      await categoryService.create(name)
      setNewName('')
      await loadCategories()
      toast.success('Category created')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to create category'
      setError(msg)
      toast.error(msg)
    } finally {
      setCreating(false)
    }
  }

  const startEditing = (cat: Category) => {
    setEditingId(cat.id)
    setEditName(cat.name)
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
      await categoryService.update(id, name)
      setEditingId(null)
      setEditName('')
      await loadCategories()
      toast.success('Category renamed')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to rename category'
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
      await categoryService.delete(deleteTarget.id)
      setDeleteTarget(null)
      await loadCategories()
      toast.success('Category deleted')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to delete category'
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
              placeholder="Search categories..."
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
                placeholder="Category name"
                className="h-9 text-sm rounded-xl"
                disabled={creating}
                data-testid="category-name-input"
              />
              {duplicateName && (
                <p className="text-xs text-destructive mt-1">Category &#8220;{duplicateName}&#8221; already exists</p>
              )}
            </div>
            <Button type="submit" disabled={creating || !newName.trim() || !!duplicateName} className="h-9 gap-1.5 rounded-xl px-5" data-testid="category-create-button">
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
                  <TableHead className="font-medium">Sub-categories</TableHead>
                  <TableHead className="text-right w-[160px] font-medium">Actions</TableHead>
                </tr>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={4}><div className="py-8"><Skeleton className="h-8 w-full rounded-lg" /></div></TableCell>
                  </tr>
                ) : filteredCategories.length === 0 ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={4}>
                      <div className="flex flex-col items-center justify-center py-14 text-center">
                        <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
                          <Tags className="h-7 w-7 text-muted-foreground" />
                        </div>
                        <EmptyState icon={Tags} title="No categories yet" size="sm" />
                        <p className="text-xs text-muted-foreground mt-1">Create your first category above</p>
                      </div>
                    </TableCell>
                  </tr>
                ) : (
                  paginatedCategories.map((cat, idx) => (
                    <tr key={cat.id} className="border-b border-border/50 transition-colors hover:bg-muted/30">
                      <TableCell className="text-xs tabular-nums text-muted-foreground">{(currentPage - 1) * pageSize + idx + 1}</TableCell>
                      <TableCell>
                        {editingId === cat.id ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                className="h-8 text-sm max-w-xs rounded-lg bg-background border-border/50"
                                autoFocus
                                onKeyDown={e => {
                                  if (e.key === 'Enter') handleRename(cat.id)
                                  if (e.key === 'Escape') cancelEditing()
                                }}
                              />
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => handleRename(cat.id)}
                                disabled={savingId === cat.id || !editName.trim() || !!editDuplicate}
                                className="size-7 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                {savingId === cat.id ? (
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
                              <p className="text-xs text-destructive">Category &ldquo;{editDuplicate}&rdquo; already exists</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm font-medium">{cat.name}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(cat.subCategories ?? []).map(sc => <span key={sc} className="rounded-md border border-border px-2 py-0.5 text-xs">{sc}</span>)}
                          <button
                            type="button"
                            className="text-xs text-primary hover:underline"
                            onClick={() => { setSubTarget(cat); setSubText((cat.subCategories ?? []).join('\n')) }}
                          >
                            {(cat.subCategories ?? []).length === 0 ? 'Add' : 'Edit'}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-0.5">
                          {editingId !== cat.id && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => startEditing(cat)}
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setDeleteTarget(cat)}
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
            Showing {(currentPage - 1) * pageSize + 1}&ndash;{Math.min(currentPage * pageSize, filteredCategories.length)} of {filteredCategories.length}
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

      <Dialog open={!!subTarget} onOpenChange={open => { if (!open) setSubTarget(null) }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Sub-categories of {subTarget?.name}</DialogTitle>
            <DialogDescription>One per line. A sub-category that products use can't be removed.</DialogDescription>
          </DialogHeader>
          <Textarea id="sub-categories" rows={6} value={subText} onChange={e => setSubText(e.target.value)} placeholder={'T-shirts\nTrousers'} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSubTarget(null)}>Cancel</Button>
            <Button
              disabled={savingSubs}
              onClick={async () => {
                if (!subTarget) return
                setSavingSubs(true)
                try {
                  await categoryService.update(subTarget.id, subTarget.name, subText.split(/[\n,]/).map(v => v.trim()).filter(Boolean))
                  toast.success('Sub-categories saved')
                  setSubTarget(null)
                  await loadCategories()
                } catch (err) {
                  const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
                  toast.error(msg || "Couldn't save the sub-categories")
                } finally { setSavingSubs(false) }
              }}
            >{savingSubs ? 'Saving…' : 'Save'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null) }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? It will be hidden from product forms but existing products referencing it will continue to work. You can re-create it later to reactivate.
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
