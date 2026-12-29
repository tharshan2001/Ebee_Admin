import { useState, useEffect, useCallback, useRef } from 'react';
import type { HTMLAttributes, ThHTMLAttributes } from 'react'
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { useTourStep } from '@/hooks/useTourStep'
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { productService, type ProductResponse } from '../services/productService';
import { categoryService, type Category } from '../services/categoryService';
import { pricingService, type Unit } from '../services/pricingService';
import { Button } from '@/components/ui/button';
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Pencil, Package, CheckCircle2, Power, X, LayoutList, LayoutGrid, Eye, Ellipsis, ArrowUp, ArrowDown, ArrowUpDown, Columns3 } from 'lucide-react'
import { SearchIcon, PlusIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide';
import { formatDate } from '@/lib/date';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '../lib/utils';
import { ImportButton } from '@/components/import/ImportButton'
import { DownloadButtons } from '@/components/DownloadButtons'
import { ActiveBadge } from '@/components/combo/ComboBadges'
import { StockLevelBadge } from '@/components/product/StockLevelBadge'
import { stockLevel, type StockLevel } from '@/components/product/stockLevel'
import { useAuth } from '@/contexts/AuthContext';

const VIEW_STORAGE_KEY = 'ebee.productList.viewMode'
const COLUMNS_STORAGE_KEY = 'ebee.productList.hiddenColumns'
type ViewMode = 'table' | 'grid'
type ColumnKey = 'itemCode' | 'category' | 'status' | 'stock' | 'price'
type SortKey = 'name' | 'stock' | 'price'
type SortState = { key: SortKey; dir: 'asc' | 'desc' }

const COLUMN_OPTIONS: { key: ColumnKey; label: string }[] = [
  { key: 'itemCode', label: 'Item code' },
  { key: 'category', label: 'Category' },
  { key: 'status', label: 'Status' },
  { key: 'stock', label: 'Stock' },
  { key: 'price', label: 'Price' },
]

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'name,asc', label: 'Name A to Z' },
  { value: 'stock,asc', label: 'Least stock' },
  { value: 'stock,desc', label: 'Most stock' },
  { value: 'price,asc', label: 'Lowest price' },
  { value: 'price,desc', label: 'Highest price' },
]

const DEFAULT_HIDDEN_COLUMNS: ColumnKey[] = ['itemCode', 'category', 'status']

function loadViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'grid' ? 'grid' : 'table'
  } catch {
    return 'table'
  }
}

function loadHiddenColumns(): ColumnKey[] {
  try {
    const stored = localStorage.getItem(COLUMNS_STORAGE_KEY)
    if (stored == null) return DEFAULT_HIDDEN_COLUMNS
    const raw = JSON.parse(stored)
    return Array.isArray(raw)
      ? raw.filter((k): k is ColumnKey => COLUMN_OPTIONS.some(c => c.key === k))
      : DEFAULT_HIDDEN_COLUMNS
  } catch {
    return DEFAULT_HIDDEN_COLUMNS
  }
}

const reasonOf = (error: unknown): string | undefined =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message

const formatPrice = (value: number) =>
  `LKR ${value.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function PriceCell({ product, className }: { product: ProductResponse; className?: string }) {
  const effective = product.effectivePrice ?? product.price
  const discounted = product.effectivePrice != null && product.effectivePrice !== product.price
  return (
    <span className={className}>
      {formatPrice(effective)}
      {discounted && <s className="ml-1.5 text-xs font-normal text-muted-foreground">{formatPrice(product.price)}</s>}
    </span>
  )
}

const STOCK_BAR_CAP = 50
const STOCK_BAR_TONE: Record<StockLevel, string> = { out: 'bg-destructive', low: 'bg-amber-500', ok: 'bg-emerald-500' }

function StockMeter({ available, level }: { available: number; level: StockLevel }) {
  const width = level === 'out' ? 0 : Math.max(8, Math.min(100, Math.round((available / STOCK_BAR_CAP) * 100)))
  return (
    <span className="inline-block h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <span className={cn('block h-full rounded-full', STOCK_BAR_TONE[level])} style={{ width: `${width}%` }} />
    </span>
  )
}

function SummaryFigure({ label, value, dot, selected, onClick }: {
  label: string
  value: string
  dot?: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2 border-b-2 px-4 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected ? 'border-b-primary bg-primary/5' : 'border-b-transparent hover:bg-muted/40',
      )}
    >
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', dot)} aria-hidden="true" />}
      <span className="truncate text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-medium tabular-nums text-foreground">{value}</span>
    </button>
  )
}

export default function ProductList() {
  useTourStep('/products')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const categoryFilter = searchParams.get('category') || 'all'
  const stockFilter = searchParams.get('stock') || 'all'
  const activeFilter = searchParams.get('active')
  const activeParam = activeFilter === '1' ? 'true' : activeFilter === '0' ? 'false' : 'all'
  const stockMode = searchParams.get('mode')
  const stockProductId = searchParams.get('productId')

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [searchInput, setSearchInput] = useState(search);
  const loadRequestId = useRef(0);
  const searchDebouncePrimed = useRef(false);
  const [summaryCounts, setSummaryCounts] = useState<{ total: number; active: number; low: number; out: number } | null>(null);
  const [summaryError, setSummaryError] = useState(false);
  const [summaryToken, setSummaryToken] = useState(0);
  const summaryRequestId = useRef(0);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState(false);
  const [units, setUnits] = useState<Unit[]>([]);
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const [viewMode, setViewMode] = useState<ViewMode>(loadViewMode)
  const changeView = (mode: ViewMode) => {
    setViewMode(mode)
    try { localStorage.setItem(VIEW_STORAGE_KEY, mode) } catch { /* storage unavailable */ }
  }
  const [hiddenColumns, setHiddenColumns] = useState<ColumnKey[]>(loadHiddenColumns)
  const toggleColumn = (key: ColumnKey, visible: boolean) => {
    setHiddenColumns(prev => {
      const next = visible ? prev.filter(k => k !== key) : [...prev, key]
      try { localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
      return next
    })
  }
  const resetColumns = () => {
    setHiddenColumns(DEFAULT_HIDDEN_COLUMNS)
    try { localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(DEFAULT_HIDDEN_COLUMNS)) } catch { /* storage unavailable */ }
  }
  const [sort, setSort] = useState<SortState | null>(null)
  const serverSort = sort ? `${sort.key},${sort.dir}` : undefined
  const toggleSort = (key: SortKey) => {
    setSort(prev => prev?.key === key ? (prev.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' })
  }
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Kept while the window fades out, so its words don't change on the way.
  const [confirmDeactivate, setConfirmDeactivate] = useState<ProductResponse[]>([]);
  const askDeactivate = (targets: ProductResponse[]) => { setConfirmDeactivate(targets); setConfirmOpen(true) }
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);

  const loadCategories = useCallback(() => {
    categoryService.getAll()
      .then(cats => { setAllCategories(cats); setCategoriesError(false) })
      .catch(() => setCategoriesError(true))
  }, [])

  useEffect(() => { loadCategories() }, [loadCategories])

  const loadSummary = useCallback(async () => {
    const requestId = ++summaryRequestId.current
    try {
      let counts: { total: number; active: number; low: number; out: number }
      if (isAdmin) {
        const stats = await productService.getProductStats()
        counts = { total: stats.total, active: stats.active, low: stats.lowStock, out: stats.outOfStock }
      } else {
        // Catalogue totals are for admins; others can count what they may see.
        const count = async (stock?: string) => (await productService.getAllProductsPaginated({ page: 0, size: 1, stock })).totalElements
        const [total, low, out] = await Promise.all([count(), count('low'), count('out')])
        counts = { total, active: total, low, out }
      }
      if (requestId !== summaryRequestId.current) return
      setSummaryCounts(counts)
      setSummaryError(false)
    } catch {
      if (requestId !== summaryRequestId.current) return
      setSummaryCounts(null)
      setSummaryError(true)
    }
  }, [isAdmin])

  useEffect(() => { void loadSummary() }, [loadSummary, summaryToken])

  useEffect(() => {
    if (isAdmin || user?.role === 'AGENT') pricingService.listUnits().then(setUnits).catch(() => {})
  }, [isAdmin, user?.role])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    if (stockMode === 'stock' && stockProductId) {
      navigate(`/products/${stockProductId}`, { replace: true })
    }
  }, [stockMode, stockProductId, navigate])

  const pageSize = [10, 25, 50, 100].includes(Number(searchParams.get('size'))) ? Number(searchParams.get('size')) : 25;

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
    if (!searchDebouncePrimed.current) {
      searchDebouncePrimed.current = true
      return
    }
    const timer = setTimeout(() => {
      // Someone who has already clicked through to another page must not be pulled back here.
      if (window.location.pathname !== '/products') return
      if (searchInput !== search) {
        updateSearchParams({ search: searchInput || undefined, page: undefined })
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, search, updateSearchParams])

  const loadProducts = useCallback(async (options?: { silent?: boolean }) => {
    const requestId = ++loadRequestId.current;
    if (!options?.silent) setLoading(true);
    setSelectedIds(new Set())
    try {
      const params: NonNullable<Parameters<typeof productService.getAllProductsPaginated>[0]> = { page: currentPage - 1, size: pageSize, search: search || undefined, active: activeParam };
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (stockFilter !== 'all') params.stock = stockFilter;
      if (serverSort) params.sort = serverSort;
      const pageData = await productService.getAllProductsPaginated(params);
      if (requestId !== loadRequestId.current) return;
      if (pageData.content.length === 0 && pageData.totalElements > 0 && currentPage > 1) {
        updateSearchParams({ page: currentPage > 2 ? String(currentPage - 1) : undefined })
        return
      }
      setProducts(pageData.content);
      setTotalElements(pageData.totalElements);
      setTotalPagesState(pageData.totalPages);
      setLoadError(null);
    } catch (error) {
      if (requestId !== loadRequestId.current) return;
      console.error('Failed to load products:', error);
      const status = (error as { response?: { status?: number } })?.response?.status
      setLoadError(
        status === 403
          ? { message: "You don't have permission to view products.", retryable: false }
          : status === 401
            ? { message: 'Your session has expired. Sign in again.', retryable: false }
            : { message: "Couldn't load products. Check your connection and try again.", retryable: true },
      );
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [currentPage, pageSize, search, categoryFilter, stockFilter, activeParam, serverSort, updateSearchParams]);

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const categories = ['all', ...allCategories.map(c => c.name)]

  const totalPages = totalPagesState;
  const hasFilters = !!search || categoryFilter !== 'all' || stockFilter !== 'all' || activeFilter != null;
  const stockStatusFiltered = stockFilter !== 'all' || activeFilter != null;

  const unitLabel = useCallback((product: ProductResponse) => {
    const id = product.unitId ?? product.inventory?.unitId
    return (units.find(u => u.id === id) ?? units.find(u => u.name === 'Piece'))?.shortName ?? ''
  }, [units])

  const viewProduct = (product: ProductResponse) => {
    setInspectId(null)
    navigate(`/products/${product.id}`)
  }

  const inspectProduct = inspectId ? products.find(p => p.id === inspectId) ?? null : null

  const openCreate = () => {
    navigate(`/products/new`)
  }

  const handleSearchChange = (value: string) => {
    setSearchInput(value)
  }

  const clearAllFilters = () => {
    setSearchInput('')
    updateSearchParams({ search: undefined, category: undefined, stock: undefined, active: undefined, page: undefined })
  }

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const handleFilterChange = (updates: Record<string, string | undefined>) => {
    updateSearchParams({ ...updates, page: undefined })
  }

  /** Turns products on or off one by one, then reloads the list and the counts. */
  const setActive = async (targets: ProductResponse[], on: boolean) => {
    setBatchBusy(true)
    let reason: string | undefined
    let failed = 0
    for (const product of targets) {
      setPendingId(product.id)
      try {
        await (on ? productService.activateProduct(product.id) : productService.deactivateProduct(product.id))
      } catch (error) {
        failed += 1
        reason ??= reasonOf(error)
      }
    }
    const verb = on ? 'activate' : 'deactivate'
    if (failed > 0) {
      toast.error(targets.length === 1 ? reason ?? `Couldn't ${verb} “${targets[0].name}”` : `Couldn't ${verb} ${failed} of ${targets.length} products`,
        targets.length > 1 && reason ? { description: reason } : undefined)
    } else {
      toast.success(targets.length === 1 ? `“${targets[0].name}” ${verb}d` : `${targets.length} products ${verb}d`)
    }
    setSummaryToken(t => t + 1)
    await loadProducts({ silent: true })
    setPendingId(null)
    setBatchBusy(false)
    return failed === 0
  }

  const selected = products.filter(p => selectedIds.has(p.id))
  const toActivate = selected.filter(p => !p.isActive)
  const toDeactivate = selected.filter(p => p.isActive)

  const toggleSelected = (product: ProductResponse, on: boolean) => setSelectedIds(prev => {
    const next = new Set(prev)
    if (on) next.add(product.id)
    else next.delete(product.id)
    return next
  })

  const selectBox = (product: ProductResponse) => (
    <Checkbox checked={selectedIds.has(product.id)} onCheckedChange={(on) => toggleSelected(product, on === true)} aria-label={`Select ${product.name}`} />
  )

  const exportParams = {
    search: search || undefined,
    category: categoryFilter !== 'all' ? categoryFilter : undefined,
    stock: stockFilter !== 'all' ? stockFilter : undefined,
    active: activeParam === 'all' ? undefined : activeParam,
  }

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Package}
      title="No products match these filters"
      size="sm"
      action={<Button variant="outline" size="sm" className="h-8" onClick={clearAllFilters}>Clear filters</Button>}
    />
  ) : (
    <EmptyState
      icon={Package}
      title="No products yet"
      description="Add your first product to start selling."
      size="sm"
      action={isAdmin ? <Button size="sm" className="h-8 gap-1.5" onClick={openCreate}><PlusIcon className="h-3.5 w-3.5" /> Add product</Button> : undefined}
    />
  )

  const renderActions = (product: ProductResponse) => {
    const busy = pendingId === product.id
    return (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Actions for ${product.name}`}
            disabled={busy}
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            <Ellipsis className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => setInspectId(product.id)}>
              <Eye className="size-4" />
              View
            </DropdownMenuItem>
            {isAdmin && (<>
              <DropdownMenuItem onClick={() => navigate(`/products/${product.id}/edit`)}>
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => { if (product.isActive) askDeactivate([product]); else void setActive([product], true) }} disabled={busy}>
                {product.isActive ? <Power className="size-4" /> : <CheckCircle2 className="size-4" />}
                {product.isActive ? 'Deactivate' : 'Activate'}
              </DropdownMenuItem>
            </>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  const sortHeader = (label: string, key: SortKey) => {
    const active = sort?.key === key
    const Icon = !active ? ArrowUpDown : sort?.dir === 'asc' ? ArrowUp : ArrowDown
    return (
      <button
        type="button"
        onClick={() => toggleSort(key)}
        aria-label={`Sort by ${label}`}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-sm uppercase tracking-wider transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          active ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {label}
        <Icon className={cn('size-3.5', active ? 'opacity-100' : 'opacity-50')} aria-hidden="true" />
      </button>
    )
  }

  const sortProps = (key: SortKey): ThHTMLAttributes<HTMLTableCellElement> => ({
    'aria-sort': sort?.key !== key ? 'none' : sort.dir === 'asc' ? 'ascending' : 'descending',
  })

  const renderCard = (product: ProductResponse) => {
    const available = product.inventory?.availableQuantity ?? 0
    const level = product.inventory ? stockLevel(product.inventory) : 'ok'
    const unit = unitLabel(product)
    return (
      <Card key={product.id} className="group flex flex-col gap-0 overflow-hidden py-0 transition-colors hover:border-primary/40">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
          <button
            type="button"
            aria-label={`View ${product.name}`}
            onClick={() => setInspectId(product.id)}
            className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            {product.imageUrls.length > 0 ? (
              <ImageWithFallback
                src={product.imageUrls[0]}
                alt={product.name}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                fallbackClassName="h-8 w-8 text-muted-foreground/40"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Package className="h-8 w-8 text-muted-foreground/40" />
              </div>
            )}
          </button>
          <span className="absolute left-2 top-2 flex items-center gap-1.5">
            {isAdmin && <span className="flex rounded-md bg-card p-0.5">{selectBox(product)}</span>}
            <span className="pointer-events-none rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-muted-foreground">
              {product.itemCode}
            </span>
          </span>
          <span className="pointer-events-none absolute right-2 top-2">
            <ActiveBadge active={product.isActive} />
          </span>
        </div>

        <CardContent className="flex flex-1 flex-col gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-primary" title={product.category}>
              {product.category}
            </p>
            <button
              type="button"
              onClick={() => setInspectId(product.id)}
              className="mt-0.5 line-clamp-2 min-w-0 text-left text-sm font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {product.name}
            </button>
            {product.productType === 'VARIABLE' && <Badge variant="outline" className="mt-1.5">Has variations</Badge>}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">Stock</span>
              {product.inventory ? (
                <span className="inline-flex items-center gap-2 font-medium tabular-nums">
                  <StockLevelBadge level={level} />
                  <span>{available}{unit ? ` ${unit}` : ''}</span>
                  <StockMeter available={available} level={level} />
                </span>
              ) : (
                <span className="text-muted-foreground">Not tracked</span>
              )}
            </div>
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
            <PriceCell product={product} className="text-sm font-semibold" />
            {renderActions(product)}
          </div>
        </CardContent>
      </Card>
    )
  }

  const renderCards = () => {
    if (loading) {
      return Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 w-full rounded-xl" />)
    }
    if (products.length === 0) {
      return loadError ? null : (
        <Card className="col-span-full">
          <CardContent className="p-4">{emptyState}</CardContent>
        </Card>
      )
    }
    return products.map(renderCard)
  }

  return (
    <div data-fills-screen className="flex flex-col h-full overflow-hidden">
      {loadError && (
        <div className="mb-3 flex shrink-0 items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          <span>{loadError.message}</span>
          {loadError.retryable && (
            <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={() => loadProducts()}>Retry</Button>
          )}
        </div>
      )}
      <div className="shrink-0 pb-3">
        <div data-tour="products-search" className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[140px] max-w-xs flex-1">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              aria-label="Search products"
              placeholder="Search by name or item code"
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className={cn('h-8 text-sm', searchInput ? 'pl-8 pr-8' : 'pl-8')}
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select value={categoryFilter} onValueChange={(v) => {
            if (v === '__retry') { setCategoriesError(false); loadCategories(); return }
            handleFilterChange({ category: v === 'all' ? undefined : (v ?? undefined) })
          }}>
            <SelectTrigger aria-label="Filter by category" className="w-[140px] h-8 text-xs">
              {categoryFilter === 'all' ? 'All categories' : categoryFilter}
            </SelectTrigger>
            <SelectContent>
              {categories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat === 'all' ? 'All categories' : cat}</SelectItem>
              ))}
              {categoriesError && (
                <SelectItem value="__retry" className="text-muted-foreground">Couldn't load categories — Retry</SelectItem>
              )}
            </SelectContent>
          </Select>
          <Select value={stockFilter} onValueChange={(v) => handleFilterChange({ stock: v === 'all' ? undefined : (v ?? undefined) })}>
            <SelectTrigger aria-label="Filter by stock" className="w-[130px] h-8 text-xs">
              {{ all: 'All stock', in: 'In stock', low: 'Low stock', out: 'Out of stock' }[stockFilter] ?? 'All stock'}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stock</SelectItem>
              <SelectItem value="in">In stock</SelectItem>
              <SelectItem value="low">Low stock</SelectItem>
              <SelectItem value="out">Out of stock</SelectItem>
            </SelectContent>
          </Select>
          {isAdmin && (
          <Select value={activeFilter ?? 'all'} onValueChange={(v) => handleFilterChange({ active: v === 'all' ? undefined : (v ?? undefined) })}>
            <SelectTrigger aria-label="Filter by status" className="w-[120px] h-8 text-xs">
              {{ all: 'All status', '1': 'Active', '0': 'Inactive' }[activeFilter ?? 'all'] ?? 'All status'}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="1">Active</SelectItem>
              <SelectItem value="0">Inactive</SelectItem>
            </SelectContent>
          </Select>
          )}
          {hasFilters && (
            <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground" aria-label="Clear filters" onClick={clearAllFilters}>
              Clear
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            {viewMode === 'grid' ? (
              <Select value={serverSort ?? 'newest'} onValueChange={(v) => {
                const [key, dir] = (v ?? 'newest').split(',')
                setSort(dir ? { key: key as SortKey, dir: dir as SortState['dir'] } : null)
              }}>
                <SelectTrigger aria-label="Sort products" className="h-8 w-[120px] text-xs">
                  {SORT_OPTIONS.find(o => o.value === (serverSort ?? 'newest'))?.label ?? 'Name Z to A'}
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Choose columns"
                title="Choose columns"
                className="inline-flex size-8 items-center justify-center rounded-md border border-border text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Columns3 className="size-3.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {COLUMN_OPTIONS.map(option => (
                    <DropdownMenuCheckboxItem
                      key={option.key}
                      checked={!hiddenColumns.includes(option.key)}
                      onCheckedChange={(checked) => toggleColumn(option.key, checked === true)}
                    >
                      {option.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={resetColumns}>Reset to default</DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            )}
            <div className="inline-flex items-center rounded-lg border border-border p-0.5" role="group" aria-label="View">
              <Button
                variant="ghost"
                size="sm"
                className={cn('relative isolate h-7 gap-1.5 px-2 text-xs', viewMode === 'table' ? 'text-foreground' : 'text-muted-foreground')}
                aria-label="Table view"
                title="Table view"
                aria-pressed={viewMode === 'table'}
                onClick={() => changeView('table')}
              >
                {viewMode === 'table' && <GlideHighlight group="product-view" className="bg-muted shadow-none" />}
                <LayoutList className="size-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={cn('relative isolate h-7 gap-1.5 px-2 text-xs', viewMode === 'grid' ? 'text-foreground' : 'text-muted-foreground')}
                aria-label="Grid view"
                title="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => changeView('grid')}
              >
                {viewMode === 'grid' && <GlideHighlight group="product-view" className="bg-muted shadow-none" />}
                <LayoutGrid className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
            {isAdmin && (<>
              <DownloadButtons path="products" params={exportParams} />
              <ImportButton type="products" className="h-8 gap-1.5" />
              <Button onClick={openCreate} size="sm" className="gap-1.5 h-8" data-testid="add-product-button">
                <PlusIcon className="h-3.5 w-3.5" />
                Add product
              </Button>
            </>)}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <Card className="overflow-hidden py-0">
          <div className="flex divide-x divide-border">
            <SummaryFigure
              label="All products"
              value={(summaryCounts?.total ?? totalElements).toLocaleString('en-US')}
              selected={!stockStatusFiltered}
              onClick={() => handleFilterChange({ active: undefined, stock: undefined })}
            />
            {isAdmin && (
              <SummaryFigure
                label="Active"
                value={summaryCounts?.active.toLocaleString('en-US') ?? '—'}
                dot="bg-emerald-500"
                selected={activeFilter === '1'}
                onClick={() => handleFilterChange({ active: activeFilter === '1' ? undefined : '1', stock: undefined })}
              />
            )}
            <SummaryFigure
              label="Low stock"
              value={summaryCounts?.low.toLocaleString('en-US') ?? '—'}
              dot="bg-amber-500"
              selected={stockFilter === 'low'}
              onClick={() => handleFilterChange({ stock: stockFilter === 'low' ? undefined : 'low', active: undefined })}
            />
            <SummaryFigure
              label="Out of stock"
              value={summaryCounts?.out.toLocaleString('en-US') ?? '—'}
              dot="bg-destructive"
              selected={stockFilter === 'out'}
              onClick={() => handleFilterChange({ stock: stockFilter === 'out' ? undefined : 'out', active: undefined })}
            />
          </div>
          {summaryError && (
            <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              <button type="button" onClick={() => setSummaryToken(t => t + 1)} className="cursor-pointer underline transition-colors hover:text-foreground">
                Couldn't load the counts. Retry
              </button>
            </div>
          )}
        </Card>

        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2" role="region" aria-label="Bulk actions">
            <span className="text-sm font-medium">{selectedIds.size} selected</span>
            <Button variant="outline" size="sm" className="h-8" disabled={batchBusy || toActivate.length === 0} onClick={() => void setActive(toActivate, true)}>Activate</Button>
            <Button variant="outline" size="sm" className="h-8" disabled={batchBusy || toDeactivate.length === 0} onClick={() => askDeactivate(toDeactivate)}>Deactivate</Button>
            <Button variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={() => setSelectedIds(new Set())}>Clear</Button>
          </div>
        )}

        {viewMode === 'table' ? (
          <>
        <div className="hidden md:block">
          <DataTable
            rows={products}
            frame={false}
            tableContainerClassName="overflow-visible"
            getRowKey={(product) => product.id}
            loading={loading}
            onRowClick={(product) => setInspectId(product.id)}
            empty={loadError ? undefined : emptyState}
            columns={[
              { id: 'select', width: 'w-10', hidden: !isAdmin,
                header: (
                  <Checkbox
                    checked={products.length > 0 && products.every(p => selectedIds.has(p.id))}
                    indeterminate={products.some(p => selectedIds.has(p.id)) && !products.every(p => selectedIds.has(p.id))}
                    onCheckedChange={(on) => setSelectedIds(prev => {
                      const next = new Set(prev)
                      products.forEach(p => {
                        if (on) next.add(p.id)
                        else next.delete(p.id)
                      })
                      return next
                    })}
                    aria-label="Select all products on this page"
                  />
                ),
                cell: selectBox },
              { id: 'product', header: sortHeader('Product', 'name'), headProps: sortProps('name'), className: 'py-2',
                cell: (product) => (
                  <div className="flex max-w-md items-center gap-3">
                    <div className="size-8 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {product.imageUrls.length > 0 ? (
                        <ImageWithFallback src={product.imageUrls[0]} alt="" className="h-full w-full object-cover" fallbackClassName="h-5 w-5 text-muted-foreground/40" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center"><Package className="h-5 w-5 text-muted-foreground/40" /></div>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <button type="button" className="truncate text-left font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background" onClick={() => setInspectId(product.id)}>{product.name}</button>
                      {product.productType === 'VARIABLE' && <Badge variant="outline">Has variations</Badge>}
                      {!product.isActive && hiddenColumns.includes('status') && <ActiveBadge active={false} />}
                    </div>
                  </div>
                ) },
              { id: 'itemCode', header: 'Item code', hidden: hiddenColumns.includes('itemCode'),
                cell: (product) => (
                  <span className="inline-block rounded border border-border px-1 font-mono text-xs tabular-nums text-muted-foreground">{product.itemCode}</span>
                ) },
              { id: 'category', header: 'Category', hidden: hiddenColumns.includes('category'),
                cell: (product) => <span className="block max-w-[160px] truncate text-sm text-muted-foreground" title={product.category}>{product.category}</span> },
              { id: 'status', header: 'Status', hidden: hiddenColumns.includes('status'),
                cell: (product) => <ActiveBadge active={product.isActive} /> },
              { id: 'stock', header: sortHeader('Stock', 'stock'), headProps: sortProps('stock'), className: 'py-2', align: 'right', hidden: hiddenColumns.includes('stock'),
                cell: (product) => {
                  const inventory = product.inventory
                  if (!inventory) return <span className="text-muted-foreground">—</span>
                  const unit = unitLabel(product)
                  const level = stockLevel(inventory)
                  return (
                    <div className="flex items-center justify-end gap-2.5">
                      <StockLevelBadge level={level} />
                      <span className="text-sm font-medium tabular-nums">{inventory.availableQuantity}{unit ? ` ${unit}` : ''}</span>
                      <StockMeter available={inventory.availableQuantity} level={level} />
                    </div>
                  )
                } },
              { id: 'price', header: sortHeader('Price', 'price'), headProps: sortProps('price'), align: 'right', className: 'py-2 tabular-nums', hidden: hiddenColumns.includes('price'),
                cell: (product) => <PriceCell product={product} /> },
              { id: 'actions', header: 'Actions', align: 'right', width: 'w-24', className: 'py-2', headProps: { 'data-tour': 'products-actions' } as HTMLAttributes<HTMLTableCellElement>,
                cell: (product) => renderActions(product) },
            ]}
          />
        </div>

        <div className="space-y-3 md:hidden">
          {renderCards()}
        </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {renderCards()}
          </div>
        )}
      </div>

      {!loading && !loadError && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-2 pr-20 text-sm text-muted-foreground">
            <div className="flex items-center gap-3">
              <p>
                {totalElements === 0
                  ? 'No products'
                  : <>Showing {(currentPage - 1) * pageSize + 1}&ndash;{Math.min(currentPage * pageSize, totalElements)} of {totalElements}</>}
              </p>
              <Select value={String(pageSize)} onValueChange={(v) => updateSearchParams({ size: v && v !== '25' ? v : undefined, page: undefined })}>
                <SelectTrigger aria-label="Rows per page" className="h-8 w-[110px] text-xs">{pageSize} per page</SelectTrigger>
                <SelectContent>
                  {[10, 25, 50, 100].map(n => <SelectItem key={n} value={String(n)}>{n} per page</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="h-8"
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
                  Next <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            )}
          </div>
        )}

      <Sheet open={!!inspectProduct} onOpenChange={(open) => { if (!open) setInspectId(null) }}>
        <SheetContent className="gap-0 overflow-hidden sm:max-w-md">
          <SheetHeader className="border-b border-border pr-12">
            <div className="flex items-center gap-2">
              <SheetTitle className="truncate">{inspectProduct?.name}</SheetTitle>
              {inspectProduct && <ActiveBadge active={inspectProduct.isActive} />}
            </div>
            <SheetDescription>
              <span className="font-mono tabular-nums">{inspectProduct?.itemCode}</span>
              <span aria-hidden="true"> · </span>
              {inspectProduct?.category}
              {inspectProduct?.brand ? <><span aria-hidden="true"> · </span>{inspectProduct.brand}</> : null}
            </SheetDescription>
          </SheetHeader>

          {inspectProduct && (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                <div className="flex gap-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {inspectProduct.imageUrls.length > 0 ? (
                      <ImageWithFallback src={inspectProduct.imageUrls[0]} alt={inspectProduct.name} className="h-full w-full object-cover" fallbackClassName="h-6 w-6 text-muted-foreground/40" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center"><Package className="h-6 w-6 text-muted-foreground/40" /></div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <PriceCell product={inspectProduct} className="text-base font-semibold" />
                    {inspectProduct.productType === 'VARIABLE' && <Badge variant="outline">Has variations</Badge>}
                    {inspectProduct.notForSelling && <Badge variant="outline">Not for sale</Badge>}
                  </div>
                </div>

                <section className="rounded-lg border border-border p-3" aria-label="Stock">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Available stock</span>
                    {inspectProduct.inventory && <StockLevelBadge level={stockLevel(inspectProduct.inventory)} />}
                  </div>
                  {inspectProduct.inventory ? (
                    <>
                      <p className="mt-1 text-2xl font-semibold tabular-nums">
                        {inspectProduct.inventory.availableQuantity}
                        {unitLabel(inspectProduct) ? <span className="ml-1 text-sm font-normal text-muted-foreground">{unitLabel(inspectProduct)}</span> : null}
                      </p>
                      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
                        <div><dt className="text-muted-foreground">On hand</dt><dd className="mt-0.5 font-medium tabular-nums">{inspectProduct.inventory.quantity}</dd></div>
                        <div><dt className="text-muted-foreground">Reserved</dt><dd className="mt-0.5 font-medium tabular-nums">{inspectProduct.inventory.reservedQuantity}</dd></div>
                        <div><dt className="text-muted-foreground">Reorder at</dt><dd className="mt-0.5 font-medium tabular-nums">{inspectProduct.inventory.reorderLevel ?? '—'}</dd></div>
                      </dl>
                      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
                        <span className="text-muted-foreground">Stock value (retail)</span>
                        <span className="font-medium tabular-nums">{formatPrice(inspectProduct.inventory.availableQuantity * (inspectProduct.effectivePrice ?? inspectProduct.price))}</span>
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {inspectProduct.productType === 'VARIABLE' ? 'This product has variations. Stock is tracked on each variation.' : 'Stock is not tracked for this product.'}
                    </p>
                  )}
                </section>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div><dt className="text-muted-foreground">Type</dt><dd className="mt-0.5 font-medium">{inspectProduct.productType === 'VARIABLE' ? 'Variable' : 'Single'}</dd></div>
                  <div><dt className="text-muted-foreground">Warehouse</dt><dd className="mt-0.5 font-medium">{inspectProduct.inventory?.warehouseLocation || '—'}</dd></div>
                  <div><dt className="text-muted-foreground">Updated</dt><dd className="mt-0.5 font-medium">{formatDate(inspectProduct.updatedAt)}</dd></div>
                  <div><dt className="text-muted-foreground">Created</dt><dd className="mt-0.5 font-medium">{formatDate(inspectProduct.createdAt)}</dd></div>
                </dl>

                {inspectProduct.description && (
                  <div>
                    <p className="mb-1 text-xs font-medium text-muted-foreground">Description</p>
                    <p className="line-clamp-4 text-sm text-foreground">{inspectProduct.description}</p>
                  </div>
                )}
              </div>

              <SheetFooter className="flex-row justify-end border-t border-border">
                {isAdmin && <Button variant="outline" size="sm" className="h-8" onClick={() => { setInspectId(null); navigate(`/products/${inspectProduct.id}/edit`) }}>Edit</Button>}
                <Button size="sm" className="h-8" onClick={() => viewProduct(inspectProduct)}>View details</Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={confirmOpen} onOpenChange={(open) => { if (!open && !batchBusy) setConfirmOpen(false) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmDeactivate.length === 1 ? `Deactivate ${confirmDeactivate[0].name}?` : `Deactivate ${confirmDeactivate.length} products?`}</DialogTitle>
            <DialogDescription>
              {confirmDeactivate.length === 1 ? 'It comes off sale' : 'They come off sale'} for customers and agents. Stock and history stay, and you can activate {confirmDeactivate.length === 1 ? 'it' : 'them'} again at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" className="h-8" disabled={batchBusy} onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button size="sm" className="h-8" disabled={batchBusy} onClick={async () => {
              const done = await setActive(confirmDeactivate, false)
              // One product that was refused stays open to try again; for several, the list shows who is left.
              if (done || confirmDeactivate.length > 1) setConfirmOpen(false)
            }}>{batchBusy ? 'Deactivating…' : 'Deactivate'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
