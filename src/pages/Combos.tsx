import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Package, Pencil, Power } from 'lucide-react'
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, PlusIcon, SearchIcon, XIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { DownloadButtons } from '@/components/DownloadButtons'
import { ActiveBadge, RuleBadge } from '@/components/combo/ComboBadges'
import { availabilityDot, comboAvailability, money } from '@/components/combo/comboPresentation'
import { comboService } from '@/services/comboService'
import { cn } from '@/lib/utils'
import type { ComboResponse } from '@/types/combo'

export default function Combos() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [combos, setCombos] = useState<ComboResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const pageSize = 10
  const [deleteTarget, setDeleteTarget] = useState<ComboResponse | null>(null)
  const [deleting, setDeleting] = useState(false)
  const loadRequestId = useRef(0)

  const loadCombos = useCallback(async () => {
    const requestId = ++loadRequestId.current
    setLoading(true)
    setLoadError(null)
    try {
      const data = await comboService.getAllCombos(page, pageSize, debouncedSearch || undefined)
      if (requestId !== loadRequestId.current) return
      setCombos(data.content)
      setTotalPages(data.totalPages)
      setTotalElements(data.totalElements)
    } catch (err: unknown) {
      if (requestId !== loadRequestId.current) return
      const axiosErr = err as { response?: { data?: { message?: string } } }
      setLoadError(axiosErr.response?.data?.message || 'Failed to load combos')
    } finally {
      if (requestId === loadRequestId.current) setLoading(false)
    }
  }, [page, debouncedSearch])

  useEffect(() => {
    loadCombos()
  }, [loadCombos])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (searchParams.get('new') === '1') navigate('/combos/new', { replace: true })
  }, [navigate, searchParams])

  const clearSearch = () => {
    setSearch('')
    setDebouncedSearch('')
    setPage(0)
  }

  const openCreate = () => navigate('/combos/new')
  const openCombo = (combo: ComboResponse) => navigate(`/combos/${combo.id}`)
  const editCombo = (combo: ComboResponse) => navigate(`/combos/${combo.id}/edit`)

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setLoadError(null)
    try {
      await comboService.deleteCombo(deleteTarget.id)
      setDeleteTarget(null)
      if (combos.length === 1 && page > 0) {
        setPage(p => p - 1)
      } else {
        await loadCombos()
      }
      toast.success('Combo deactivated')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const message = axiosErr.response?.data?.message || 'Failed to delete combo'
      setLoadError(message)
      toast.error(message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 space-y-3 pb-4">
        {loadError && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            <span>{loadError}</span>
            <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={() => loadCombos()}>Retry</Button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <SearchIcon className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search combos"
              placeholder="Search combos by name..."
              className="h-9 pl-8 pr-8 text-sm"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={clearSearch}
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <p className="hidden text-xs text-muted-foreground sm:block">
            {totalElements} {totalElements === 1 ? 'combo' : 'combos'}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <DownloadButtons path="combos" />
            <Button onClick={openCreate} className="h-9 gap-1.5 rounded-lg px-4" data-testid="combo-create-button">
              <PlusIcon className="h-3.5 w-3.5" />
              Create combo
            </Button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="overflow-hidden rounded-xl border border-border/50 bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="h-9 pl-4">Combo</TableHead>
                <TableHead className="hidden h-9 md:table-cell">Includes</TableHead>
                <TableHead className="hidden h-9 sm:table-cell">Availability</TableHead>
                <TableHead className="h-9 text-right">Price</TableHead>
                <TableHead className="hidden h-9 sm:table-cell">Status</TableHead>
                <TableHead className="h-9 w-[132px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index} className="hover:bg-transparent">
                    <TableCell colSpan={6} className="py-3">
                      <Skeleton className="h-9 w-full rounded-lg" />
                    </TableCell>
                  </TableRow>
                ))
              ) : combos.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="py-0">
                    <EmptyState
                      icon={search ? SearchIcon : Package}
                      title={search ? `No combos match “${search}”` : 'No combos yet'}
                      description={search ? 'Try another combo name.' : 'Bundle products into a combo to sell them together.'}
                      action={search
                        ? <Button variant="outline" size="sm" className="h-8" onClick={clearSearch}>Clear search</Button>
                        : <Button size="sm" className="h-8 gap-1.5" onClick={openCreate}><PlusIcon className="h-3.5 w-3.5" />Create combo</Button>}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                combos.map(combo => {
                  const availability = comboAvailability(combo)
                  return (
                    <TableRow
                      key={combo.id}
                      className="group cursor-pointer"
                      onClick={() => openCombo(combo)}
                    >
                      <TableCell className="py-3 pl-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <Package className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={e => { e.stopPropagation(); openCombo(combo) }}
                              className="max-w-[280px] truncate rounded-sm text-left text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                            >
                              {combo.name}
                            </button>
                            <p className="max-w-[320px] truncate text-xs text-muted-foreground">
                              {combo.itemCode ?? 'No item code'}
                              {combo.description ? ` · ${combo.description}` : ''}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden py-3 md:table-cell">
                        <p className="text-sm text-foreground">{combo.items.length} {combo.items.length === 1 ? 'product' : 'products'}</p>
                        <div className="mt-1"><RuleBadge combo={combo} /></div>
                      </TableCell>
                      <TableCell className="hidden py-3 sm:table-cell">
                        <div className="flex items-center gap-2">
                          <span className={cn('size-1.5 rounded-full', availabilityDot[availability.tone])} />
                          <span className="text-sm tabular-nums text-foreground">{availability.label}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{availability.detail}</p>
                      </TableCell>
                      <TableCell className="py-3 text-right text-sm font-medium tabular-nums text-foreground">
                        {money(combo.comboPrice)}
                      </TableCell>
                      <TableCell className="hidden py-3 sm:table-cell">
                        <ActiveBadge active={combo.isActive} />
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={e => { e.stopPropagation(); openCombo(combo) }}
                            className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                            title="View combo details"
                            aria-label={`View ${combo.name}`}
                          >
                            <ExternalLinkIcon className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={e => { e.stopPropagation(); editCombo(combo) }}
                            className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                            title="Edit combo"
                            aria-label={`Edit ${combo.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={e => { e.stopPropagation(); setDeleteTarget(combo) }}
                            disabled={!combo.isActive}
                            className="size-8 rounded-lg text-muted-foreground hover:text-destructive disabled:opacity-40"
                            title={combo.isActive ? 'Deactivate combo' : 'Already inactive'}
                            aria-label={combo.isActive ? `Deactivate ${combo.name}` : `${combo.name} is already inactive`}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {!loading && totalPages > 1 && (
        <div className="flex shrink-0 items-center justify-between border-t border-border/50 py-2.5 text-sm text-muted-foreground">
          <p>
            Showing {page * pageSize + 1}&ndash;{Math.min((page + 1) * pageSize, totalElements)} of {totalElements}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline" size="sm"
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="h-8 rounded-lg border-border/50"
            >
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {(() => {
              const pages: (number | string)[] = []
              if (totalPages <= 5) {
                for (let i = 0; i < totalPages; i++) pages.push(i)
              } else {
                pages.push(0)
                if (page > 2) pages.push('...')
                const start = Math.max(1, page - 1)
                const end = Math.min(totalPages - 2, page + 1)
                for (let i = start; i <= end; i++) pages.push(i)
                if (page < totalPages - 3) pages.push('...')
                pages.push(totalPages - 1)
              }
              return pages.map((p, i) =>
                typeof p === 'string' ? (
                  <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
                ) : (
                  <Button
                    key={p}
                    variant={p === page ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 min-w-9 text-xs"
                    onClick={() => setPage(p)}
                  >
                    {p + 1}
                  </Button>
                )
              )
            })()}
            <Button
              variant="outline" size="sm"
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="h-8 rounded-lg border-border/50"
            >
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate combo</AlertDialogTitle>
            <AlertDialogDescription>
              Deactivate <strong>{deleteTarget?.name}</strong>? It will be hidden from new orders. Existing orders keep working, and you can re-create it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTarget(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
            >
              {deleting ? 'Deactivating...' : 'Deactivate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
