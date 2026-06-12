import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast';
import { Plus, Pencil, Trash2, Check, X, Tags, Search, ChevronLeft, ChevronRight } from 'lucide-react'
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
  const pageSize = 10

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
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load categories')
      toast.error(err.response?.data?.message || 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCategories()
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
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create category')
      toast.error(err.response?.data?.message || 'Failed to create category')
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
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to rename category')
      toast.error(err.response?.data?.message || 'Failed to rename category')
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
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete category')
      toast.error(err.response?.data?.message || 'Failed to delete category')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        {error && (
          <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-sm border border-destructive/20">
            {error}
          </div>
        )}

        <div className="flex items-end gap-3">
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search categories..."
              className="w-full pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: undefined })}
            />
          </div>

          <form onSubmit={handleCreate} className="flex items-end gap-3 ml-auto">
          <div className="flex-1 max-w-sm">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">New Category</label>
            <Input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Category name"
              className="h-8 text-sm"
              disabled={creating}
            />
          </div>
          <Button type="submit" disabled={creating || !newName.trim()} className="h-8 gap-1.5">
            {creating ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Create
          </Button>
        </form>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible"><CardContent className="p-0">
          <Table>
              <TableHeader>
                <motion.tr>
                  <TableHead className="w-[60px]">#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right w-[160px]">Actions</TableHead>
                </motion.tr>
              </TableHeader>
              <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                {loading ? (
                  <motion.tr variants={staggerItem} className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={3}><div className="py-8"><Skeleton className="h-8 w-full" /></div></TableCell>
                  </motion.tr>
                ) : filteredCategories.length === 0 ? (
                  <motion.tr variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={3}>
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <Tags className="h-8 w-8 text-muted-foreground/40 mb-2" />
                      <EmptyState icon={Tags} title="No categories yet" size="sm" />
                      <p className="text-xs text-muted-foreground/60 mt-1">Create your first category above</p>
                    </div>
                  </TableCell>
                </motion.tr>
              ) : (
                paginatedCategories.map((cat, idx) => (
                  <motion.tr key={cat.id} variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell className="text-xs tabular-nums">{(currentPage - 1) * pageSize + idx + 1}</TableCell>
                    <TableCell>
                      {editingId === cat.id ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            className="h-7 text-sm max-w-xs"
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
                            disabled={savingId === cat.id || !editName.trim()}
                            className="size-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="size-7 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-sm font-medium">{cat.name}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-0.5">
                        {editingId !== cat.id && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => startEditing(cat)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setDeleteTarget(cat)}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </motion.tr>
                ))
              )}
            </motion.tbody>
          </Table>
        </CardContent></Card>
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * pageSize + 1}&ndash;{Math.min(currentPage * pageSize, filteredCategories.length)} of {filteredCategories.length}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="h-8"
            >
              <ChevronLeft className="size-4" /> Previous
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
                    className="min-w-9 h-8 text-xs"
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
              className="h-8"
            >
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? It will be hidden from product forms but existing products referencing it will continue to work. You can re-create it later to reactivate.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
