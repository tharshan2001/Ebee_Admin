import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { HTMLAttributes } from 'react'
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
import { Trash2Icon, SearchIcon, PlusIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide';
import { formatDate } from '@/lib/date';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '../lib/utils';
import { ImportButton } from '@/components/import/ImportButton'
import { DownloadButtons } from '@/components/DownloadButtons'
import { ActiveBadge } from '@/components/combo/ComboBadges'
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
function stockBarPct(available: number): number {
  if (available <= 0) return 0
  return Math.max(8, Math.min(100, Math.round((available / STOCK_BAR_CAP) * 100)))
}

function StockMeter({ available, low, className }: { available: number; low?: boolean; className?: string }) {
  const tone = available <= 0 ? 'bg-destructive' : low ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <span className={cn('inline-block h-1.5 w-14 overflow-hidden rounded-full bg-muted align-middle', className)} aria-hidden="true">
      <span className={cn('block h-full rounded-full', tone)} style={{ width: `${stockBarPct(available)}%` }} />
    </span>
  )
}

function SummaryFigure({ label, value, hint, dot, selected, onClick, divider }: {
  label: string
  value: string
  hint: string
  dot?: string
  selected: boolean
  onClick: () => void
  divider?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'relative flex min-w-0 flex-col items-start border-b-2 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected ? 'border-primary bg-primary/5' : 'border-transparent hover:bg-muted/40',
        divider && 'sm:border-l sm:border-border',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        {dot && <span className={cn('size-1.5 shrink-0 rounded-full', dot)} aria-hidden="true" />}
        <span className="truncate">{label}</span>
      </span>
      <span className="mt-1 block text-2xl font-medium tabular-nums text-foreground">{value}</span>
      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{hint}</span>
    </button>
  )
}

const CATEGORY_BAR = ['bg-emerald-500', 'bg-amber-500', 'bg-sky-500', 'bg-violet-500', 'bg-rose-500', 'bg-teal-500']
const CATEGORY_DOT = ['bg-emerald-500', 'bg-amber-500', 'bg-sky-500', 'bg-violet-500', 'bg-rose-500', 'bg-teal-500']

export default function ProductList() {
  useTourStep('/products')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const categoryFilter = searchParams.get('category') || 'all'
  const stockFilter = searchParams.get('stock') || 'all'
  const activeFilter = searchParams.get('active')
  const showActiveOnly = activeFilter === '1'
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
  const serverSort = sort && sort.key !== 'stock' ? `${sort.key},${sort.dir}` : undefined
  const toggleSort = (key: SortKey) => {
    setSort(prev => prev?.key === key ? (prev.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' })
  }
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<ProductResponse | null>(null);
  const [pending, setPending] = useState<{ id: string; kind: 'delete' | 'deactivate' | 'activate' } | null>(null);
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
      let active = 0
      let low = 0
      let out = 0
      let total = 0
      let page = 0
      for (;;) {
        const data = await productService.getAllProductsPaginated({ page, size: 100 })
        total = data.totalElements
        for (const product of data.content) {
          if (product.isActive) active += 1
          if (!product.inventory) continue
          const available = product.inventory.availableQuantity ?? 0
          if (available <= 0) out += 1
          else if (product.inventory.isLowStock) low += 1
        }
        if (data.last || data.content.length === 0) break
        page += 1
      }
      if (requestId !== summaryRequestId.current) return
      setSummaryCounts({ total, active, low, out })
      setSummaryError(false)
    } catch {
      if (requestId !== summaryRequestId.current) return
      setSummaryCounts(null)
      setSummaryError(true)
    }
  }, [])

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
      const params: Record<string, string | number | undefined> = { page: currentPage - 1, size: pageSize, search: search || undefined };
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (stockFilter !== 'all') params.stock = stockFilter;
      if (serverSort) params.sort = serverSort;
      const pageData = !search && showActiveOnly
        ? await productService.getActiveProductsPaginated(params)
        : await productService.getAllProductsPaginated(params);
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
  }, [currentPage, pageSize, search, categoryFilter, stockFilter, showActiveOnly, serverSort, updateSearchParams]);

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const categories = useMemo(() => {
    return ['all', ...allCategories.map(c => c.name)];
  }, [allCategories]);

  const categoryMix = useMemo(() => {
    const withCounts = allCategories
      .map(c => ({ name: c.name, count: c.productCount ?? 0 }))
      .filter(c => c.count > 0)
      .sort((a, b) => b.count - a.count)
    const total = withCounts.reduce((sum, c) => sum + c.count, 0)
    return withCounts.map((c, i) => ({
      ...c,
      pct: total > 0 ? (c.count / total) * 100 : 0,
      bar: CATEGORY_BAR[i % CATEGORY_BAR.length],
      dot: CATEGORY_DOT[i % CATEGORY_DOT.length],
    }))
  }, [allCategories])

  const visibleCategoryMix = categoryMix.slice(0, 3)
  const remainingCategoryCount = categoryMix.slice(3).reduce((sum, c) => sum + c.count, 0)

  const filteredProducts = useMemo(() => {
    let result = products;
    if (categoryFilter !== 'all') result = result.filter(p => p.category === categoryFilter);
    if (activeFilter === '1') result = result.filter(p => p.isActive);
    else if (activeFilter === '0') result = result.filter(p => !p.isActive);
    if (stockFilter === 'low') result = result.filter(p => p.inventory?.isLowStock === true);
    else if (stockFilter === 'out') result = result.filter(p => p.inventory != null && p.inventory.availableQuantity <= 0);
    else if (stockFilter === 'in') result = result.filter(p => p.inventory != null && p.inventory.availableQuantity > 0 && !p.inventory.isLowStock);
    return result;
  }, [products, categoryFilter, stockFilter, activeFilter]);

  const sortedProducts = useMemo(() => {
    // Name and price are sorted server-side across all pages; stock has no
    // server field, so sort the current page client-side as a best effort.
    if (sort?.key !== 'stock') return filteredProducts
    const direction = sort.dir === 'asc' ? 1 : -1
    return [...filteredProducts].sort((a, b) =>
      ((a.inventory?.availableQuantity ?? -1) - (b.inventory?.availableQuantity ?? -1)) * direction)
  }, [filteredProducts, sort])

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

  const handleActivate = async (product: ProductResponse) => {
    setPending({ id: product.id, kind: 'activate' })
    try {
      const updated = await productService.activateProduct(product.id);
      setProducts(prev => prev.map(p => p.id === updated.id ? updated : p));
      toast.success(`“${updated.name}” activated`);
      setSummaryToken(t => t + 1)
      if (activeFilter === '0') await loadProducts({ silent: true })
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't activate product");
    } finally {
      setPending(null)
    }
  }

  const handleDeactivate = async (product: ProductResponse): Promise<boolean> => {
    setPending({ id: product.id, kind: 'deactivate' })
    try {
      await productService.deactivateProduct(product.id);
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't deactivate product");
      setPending(null)
      return false
    }
    toast.success(`“${product.name}” deactivated`);
    setSummaryToken(t => t + 1)
    await loadProducts({ silent: true });
    setPending(null)
    return true
  }

  const handleToggleActive = (product: ProductResponse) => {
    if (product.isActive) void handleDeactivate(product)
    else void handleActivate(product)
  }

  const handleBatchActivate = async () => {
    const targets = products.filter(p => selectedIds.has(p.id) && !p.isActive)
    setBatchBusy(true)
    let failed = 0
    for (const product of targets) {
      try { await productService.activateProduct(product.id) } catch { failed += 1 }
    }
    setBatchBusy(false)
    setSummaryToken(t => t + 1)
    await loadProducts({ silent: true })
    if (targets.length > 0) {
      if (failed > 0) toast.error(`Couldn't activate ${failed} of ${targets.length} products`)
      else toast.success(`Activated ${targets.length} product${targets.length === 1 ? '' : 's'}`)
    }
  }

  const handleDelete = async (product: ProductResponse): Promise<boolean> => {
    setPending({ id: product.id, kind: 'delete' })
    try {
      await productService.deleteProduct(product.id);
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't delete product");
      setPending(null)
      return false
    }
    toast.success(`“${product.name}” deleted`);
    setSummaryToken(t => t + 1)
    await loadProducts({ silent: true });
    setPending(null)
    return true
  }

  const handleBatchDeactivate = async () => {
    const targets = products.filter(p => selectedIds.has(p.id) && p.isActive)
    setBatchBusy(true)
    let failed = 0
    for (const product of targets) {
      try { await productService.deactivateProduct(product.id) } catch { failed += 1 }
    }
    setBatchBusy(false)
    setSummaryToken(t => t + 1)
    await loadProducts({ silent: true })
    if (targets.length > 0) {
      if (failed > 0) toast.error(`Couldn't deactivate ${failed} of ${targets.length} products`)
      else toast.success(`Deactivated ${targets.length} product${targets.length === 1 ? '' : 's'}`)
    }
  }

  const exportParams = {
    search: search || undefined,
    category: categoryFilter !== 'all' ? categoryFilter : undefined,
    stock: stockFilter !== 'all' ? stockFilter : undefined,
    active: activeFilter ?? undefined,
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
    const busy = pending?.id === product.id
    return (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        {isAdmin && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${product.name}`}
            onClick={() => setDeleteConfirmProduct(product)}
            disabled={busy}
            className="text-destructive hover:text-destructive/80"
          >
            <Trash2Icon className="size-4" />
          </Button>
        )}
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
              <DropdownMenuItem onClick={() => handleToggleActive(product)} disabled={busy}>
                {product.isActive ? <Power className="size-4" /> : <CheckCircle2 className="size-4" />}
                {product.isActive ? 'Deactivate' : 'Activate'}
              </DropdownMenuItem>
            </>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  const sortHeader = (label: string, key: SortKey, srOnly?: boolean) => {
    const active = sort?.key === key
    const Icon = !active ? ArrowUpDown : sort?.dir === 'asc' ? ArrowUp : ArrowDown
    return (
      <button
        type="button"
        onClick={() => toggleSort(key)}
        aria-label={`Sort by ${label}`}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          active ? 'text-foreground' : 'text-muted-foreground',
          srOnly && 'justify-end',
        )}
      >
        <span className={cn(srOnly && 'sr-only')}>{label}</span>
        <Icon className={cn('size-3.5', active ? 'opacity-100' : 'opacity-50')} />
      </button>
    )
  }

  const renderCard = (product: ProductResponse) => {
    const available = product.inventory?.availableQuantity ?? 0
    const low = product.inventory?.isLowStock ?? false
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
          <span className="pointer-events-none absolute left-2 top-2 rounded-md border border-border bg-card/90 px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-muted-foreground backdrop-blur">
            {product.itemCode}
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
                  <StockMeter available={available} low={low} />
                  <span className={cn(low && 'text-amber-700')}>{available}{unit ? ` ${unit}` : ''}</span>
                  {low && <Badge variant="warning">Low</Badge>}
                </span>
              ) : (
                <span className="text-muted-foreground">Not tracked</span>
              )}
            </div>
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
            <PriceCell product={product} className="text-sm font-semibold" />
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => setInspectId(product.id)}>
                View
              </Button>
              {isAdmin && (
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${product.name}`} onClick={() => navigate(`/products/${product.id}/edit`)}>
                  <Pencil className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const renderCards = () => {
    if (loading) {
      return Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 w-full rounded-xl" />)
    }
    if (sortedProducts.length === 0) {
      return loadError ? null : (
        <Card className="sm:col-span-2 lg:col-span-3">
          <CardContent className="p-4">{emptyState}</CardContent>
        </Card>
      )
    }
    return sortedProducts.map(renderCard)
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
        <div data-tour="products-search" className="flex flex-wrap items-center gap-3">
          <div className="relative w-full min-w-[130px] max-w-xs sm:flex-1">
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
          {hasFilters && (
            <Button variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={clearAllFilters}>
              Clear filters
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Toggle columns"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Columns3 className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Columns</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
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
            <div className="inline-flex items-center rounded-lg border border-border p-0.5" role="group" aria-label="View">
              <Button
                variant="ghost"
                size="sm"
                className={cn('relative isolate h-7 gap-1.5 px-2 text-xs', viewMode === 'table' ? 'text-foreground' : 'text-muted-foreground')}
                aria-pressed={viewMode === 'table'}
                onClick={() => changeView('table')}
              >
                {viewMode === 'table' && <GlideHighlight group="product-view" className="bg-muted shadow-none" />}
                <LayoutList className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Table</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={cn('relative isolate h-7 gap-1.5 px-2 text-xs', viewMode === 'grid' ? 'text-foreground' : 'text-muted-foreground')}
                aria-pressed={viewMode === 'grid'}
                onClick={() => changeView('grid')}
              >
                {viewMode === 'grid' && <GlideHighlight group="product-view" className="bg-muted shadow-none" />}
                <LayoutGrid className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Grid</span>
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
        <Card className="overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-4">
            <SummaryFigure
              label="All products"
              value={(summaryCounts?.total ?? totalElements).toLocaleString('en-US')}
              hint={summaryCounts ? (stockStatusFiltered ? 'Filtered view' : 'Showing all') : summaryError ? 'Counts unavailable' : 'Loading totals…'}
              selected={!stockStatusFiltered}
              onClick={() => handleFilterChange({ active: undefined, stock: undefined })}
            />
            <SummaryFigure
              label="Active"
              value={summaryCounts?.active.toLocaleString('en-US') ?? '—'}
              hint={summaryCounts ? `${(summaryCounts.total - summaryCounts.active).toLocaleString('en-US')} inactive` : '—'}
              dot="bg-primary"
              selected={activeFilter === '1'}
              onClick={() => handleFilterChange({ active: activeFilter === '1' ? undefined : '1', stock: undefined })}
              divider
            />
            <SummaryFigure
              label="Low stock"
              value={summaryCounts?.low.toLocaleString('en-US') ?? '—'}
              hint={summaryCounts ? (summaryCounts.low > 0 ? 'Below reorder level' : summaryCounts.out > 0 ? 'None low' : 'All above reorder level') : '—'}
              dot="bg-amber-500"
              selected={stockFilter === 'low'}
              onClick={() => handleFilterChange({ stock: stockFilter === 'low' ? undefined : 'low', active: undefined })}
              divider
            />
            <SummaryFigure
              label="Out of stock"
              value={summaryCounts?.out.toLocaleString('en-US') ?? '—'}
              hint={summaryCounts ? (summaryCounts.out > 0 ? 'Needs restocking' : 'Nothing out of stock') : '—'}
              dot="bg-destructive"
              selected={stockFilter === 'out'}
              onClick={() => handleFilterChange({ stock: stockFilter === 'out' ? undefined : 'out', active: undefined })}
              divider
            />
          </div>
          {summaryError && (
            <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              <button type="button" onClick={() => setSummaryToken(t => t + 1)} className="cursor-pointer underline transition-colors hover:text-foreground">
                Couldn't load summary counts — Retry
              </button>
            </div>
          )}
          <div className="border-t border-border px-4 py-3">
            {categoryMix.length > 0 ? (
              <>
                <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label="Products by category">
                  {categoryMix.map(c => <span key={c.name} className={c.bar} style={{ width: `${c.pct}%` }} />)}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  {visibleCategoryMix.map(c => (
                    <button
                      key={c.name}
                      type="button"
                      aria-pressed={categoryFilter === c.name}
                      onClick={() => handleFilterChange({ category: categoryFilter === c.name ? undefined : c.name })}
                      className={cn(
                        'inline-flex items-center gap-1.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        categoryFilter === c.name && 'text-foreground underline underline-offset-4',
                      )}
                    >
                      <span className={cn('size-1.5 rounded-full', c.dot)} aria-hidden="true" />
                      <span className="max-w-[160px] truncate">{c.name}</span>
                      <span className="tabular-nums">{c.count}</span>
                    </button>
                  ))}
                  {remainingCategoryCount > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cn('size-1.5 rounded-full', CATEGORY_DOT[3 % CATEGORY_DOT.length])} aria-hidden="true" />
                      {categoryMix.length - visibleCategoryMix.length} more
                      <span className="tabular-nums">{remainingCategoryCount}</span>
                    </span>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No category data yet.</p>
            )}
          </div>
        </Card>

        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2" role="region" aria-label="Bulk actions">
            <span className="text-sm font-medium">{selectedIds.size} selected</span>
            <Button variant="outline" size="sm" className="h-8" disabled={batchBusy} onClick={handleBatchActivate}>Activate</Button>
            <Button variant="outline" size="sm" className="h-8" disabled={batchBusy} onClick={handleBatchDeactivate}>Deactivate</Button>
            <Button variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={() => setSelectedIds(new Set())}>Clear</Button>
          </div>
        )}

        {viewMode === 'table' ? (
          <>
        <div className="hidden md:block">
          <DataTable
            rows={sortedProducts}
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
                    checked={sortedProducts.length > 0 && sortedProducts.every(p => selectedIds.has(p.id))}
                    indeterminate={sortedProducts.some(p => selectedIds.has(p.id)) && !sortedProducts.every(p => selectedIds.has(p.id))}
                    onCheckedChange={(on) => setSelectedIds(prev => {
                      const next = new Set(prev)
                      sortedProducts.forEach(p => {
                        if (on) next.add(p.id)
                        else next.delete(p.id)
                      })
                      return next
                    })}
                    aria-label="Select all products on this page"
                  />
                ),
                cell: (product) => (
                  <Checkbox
                    checked={selectedIds.has(product.id)}
                    onCheckedChange={(on) => setSelectedIds(prev => {
                      const next = new Set(prev)
                      if (on) next.add(product.id)
                      else next.delete(product.id)
                      return next
                    })}
                    aria-label={`Select ${product.name}`}
                  />
                ) },
              { id: 'product', header: sortHeader('Product', 'name'),
                cell: (product) => (
                  <div className="flex max-w-md items-center gap-3">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {product.imageUrls.length > 0 ? (
                        <ImageWithFallback src={product.imageUrls[0]} alt="" className="h-full w-full object-cover" fallbackClassName="h-5 w-5 text-muted-foreground/40" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center"><Package className="h-5 w-5 text-muted-foreground/40" /></div>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <button type="button" className="truncate text-left font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background" onClick={() => setInspectId(product.id)}>{product.name}</button>
                      {product.productType === 'VARIABLE' && <Badge variant="outline">Has variations</Badge>}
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
              { id: 'stock', header: sortHeader('Stock', 'stock'), align: 'right', hidden: hiddenColumns.includes('stock'),
                cell: (product) => {
                  const inventory = product.inventory
                  if (!inventory) return <span className="text-muted-foreground">—</span>
                  const unit = unitLabel(product)
                  return (
                    <div className="flex flex-col items-end gap-1">
                      <span className={cn('text-sm font-medium tabular-nums', inventory.isLowStock && 'text-destructive')}>
                        {inventory.availableQuantity}{unit ? ` ${unit}` : ''}
                      </span>
                      <StockMeter available={inventory.availableQuantity} low={inventory.isLowStock} />
                    </div>
                  )
                } },
              { id: 'price', header: sortHeader('Price', 'price'), align: 'right', className: 'tabular-nums', hidden: hiddenColumns.includes('price'),
                cell: (product) => <PriceCell product={product} /> },
              { id: 'actions', header: 'Actions', align: 'right', width: 'w-24', headProps: { 'data-tour': 'products-actions' } as HTMLAttributes<HTMLTableCellElement>,
                cell: (product) => renderActions(product) },
            ]}
          />
        </div>

        <div className="space-y-3 md:hidden">
          {renderCards()}
        </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                    {inspectProduct.inventory?.isLowStock && <Badge variant="warning">Low</Badge>}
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

      <Dialog open={!!deleteConfirmProduct} onOpenChange={(open) => { if (!open) setDeleteConfirmProduct(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete product</DialogTitle>
            <DialogDescription>
              Delete <strong>{deleteConfirmProduct?.name}</strong> permanently? Its stock history and item code are removed, and this can't be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" className="h-8" disabled={pending != null} onClick={() => setDeleteConfirmProduct(null)}>Cancel</Button>
            <Button variant="destructive" size="sm" className="h-8" disabled={pending != null} onClick={async () => {
              if (!deleteConfirmProduct) return
              const ok = await handleDelete(deleteConfirmProduct)
              if (ok) setDeleteConfirmProduct(null)
            }}>{pending?.kind === 'delete' ? 'Deleting…' : 'Delete'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
