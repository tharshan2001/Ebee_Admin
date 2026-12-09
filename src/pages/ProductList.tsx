import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTourStep } from '@/hooks/useTourStep'
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { productService, type ProductResponse } from '../services/productService';
import { categoryService } from '../services/categoryService';
import { Button } from '@/components/ui/button';
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { Card, CardContent } from '@/components/ui/card';
import { KpiStrip } from '@/components/ui/kpi-strip';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select';
import { Pencil, Package, CheckCircle2, AlertCircle, Columns3 } from 'lucide-react'
import { Trash2Icon, SearchIcon, PlusIcon, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from '@animateicons/react/lucide';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '../lib/utils';
import { ImportButton } from '@/components/import/ImportButton'
import { DownloadButtons } from '@/components/DownloadButtons'

type ColumnKey = 'image' | 'itemCode' | 'category' | 'brand' | 'stock' | 'price'
const OPTIONAL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: 'image', label: 'Image' },
  { key: 'itemCode', label: 'Item code' },
  { key: 'category', label: 'Category' },
  { key: 'brand', label: 'Brand' },
  { key: 'stock', label: 'Stock' },
  { key: 'price', label: 'Price' },
]
const COLUMNS_STORAGE_KEY = 'ebee.productList.hiddenColumns'

function loadHiddenColumns(): ColumnKey[] {
  try {
    const raw = JSON.parse(localStorage.getItem(COLUMNS_STORAGE_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((k): k is ColumnKey => OPTIONAL_COLUMNS.some(c => c.key === k)) : []
  } catch {
    return []
  }
}

export default function ProductList() {
  useTourStep('/products')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const categoryFilter = searchParams.get('category') || 'all'
  const stockFilter = searchParams.get('stock') || 'all'
  const showActiveOnly = searchParams.get('active') === '1'
  const stockMode = searchParams.get('mode')
  const stockProductId = searchParams.get('productId')

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [searchInput, setSearchInput] = useState(search);
  const loadRequestId = useRef(0);
  const searchDebouncePrimed = useRef(false);
  const [productStats, setProductStats] = useState<{ total: number; active: number; lowStock: number } | null>(null);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [hiddenColumns, setHiddenColumns] = useState<ColumnKey[]>(loadHiddenColumns);
  const show = (key: ColumnKey) => !hiddenColumns.includes(key)
  const columnCount = 2 + OPTIONAL_COLUMNS.filter(c => show(c.key)).length
  const updateHiddenColumns = (next: ColumnKey[]) => {
    setHiddenColumns(next)
    try { localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
  }

  useEffect(() => {
    categoryService.getAll().then(cats => setAllCategories(cats.map(c => c.name))).catch(() => {});
  }, [])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    if (stockMode === 'stock' && stockProductId) {
      navigate(`/products/${stockProductId}`, { replace: true })
    }
  }, [stockMode, stockProductId, navigate])

  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<ProductResponse | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);


  const pageSize = [10, 25, 50, 100].includes(Number(searchParams.get('size'))) ? Number(searchParams.get('size')) : 10;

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
      if (searchInput !== search) {
        updateSearchParams({ search: searchInput || undefined, page: undefined })
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, search, updateSearchParams])

  useEffect(() => {
    const requestId = ++loadRequestId.current;
    const loadProducts = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const params: Record<string, string | number | undefined> = { page: currentPage - 1, size: pageSize, search: search || undefined };
        if (categoryFilter !== 'all') params.category = categoryFilter;
        if (stockFilter !== 'all') params.stock = stockFilter;
        const pageData = search
          ? await productService.getAllProductsPaginated(params)
          : showActiveOnly
            ? await productService.getActiveProductsPaginated(params)
            : await productService.getAllProductsPaginated(params);
        if (requestId !== loadRequestId.current) return;
        setProducts(pageData.content);
        setTotalElements(pageData.totalElements);
        setTotalPagesState(pageData.totalPages);
      } catch (error) {
        if (requestId !== loadRequestId.current) return;
        console.error('Failed to load products:', error);
        setLoadError('Could not load products. Check your connection and try again.');
      } finally {
        if (requestId === loadRequestId.current) setLoading(false);
      }
    };
    loadProducts();
  }, [showActiveOnly, currentPage, pageSize, search, categoryFilter, stockFilter, reloadToken]);

  useEffect(() => {
    productService.getProductStats()
      .then(setProductStats)
      .catch(() => setProductStats(null));
  }, [products]);

  const categories = useMemo(() => {
    return ['all', ...allCategories];
  }, [allCategories]);

  const filteredProducts = useMemo(() => {
    let result = products;
    if (categoryFilter !== 'all') result = result.filter(p => p.category === categoryFilter);
    if (stockFilter === 'low') result = result.filter(p => p.inventory?.isLowStock);
    else if (stockFilter === 'out') result = result.filter(p => !p.inventory?.quantity);
    else if (stockFilter === 'in') result = result.filter(p => p.inventory?.quantity && !p.inventory?.isLowStock);
    return result;
  }, [products, categoryFilter, stockFilter]);

  const totalPages = totalPagesState;

  const viewProduct = (product: ProductResponse) => {
    navigate(`/products/${product.id}`)
  }

  const openCreate = () => {
    navigate(`/products/new`)
  }

  const handleSearchChange = (value: string) => {
    setSearchInput(value)
  }

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const handleFilterChange = (updates: Record<string, string | undefined>) => {
    updateSearchParams({ ...updates, page: undefined })
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    try {
      await productService.deleteProduct(id);
      toast.success('Product deleted');
      const params = { page: currentPage - 1, size: pageSize, search: search || undefined };
      const pageData = search
        ? await productService.getAllProductsPaginated(params)
        : showActiveOnly
          ? await productService.getActiveProductsPaginated(params)
          : await productService.getAllProductsPaginated(params);
      setProducts(pageData.content);
      setTotalElements(pageData.totalElements);
      setTotalPagesState(pageData.totalPages);
    } catch (error) {
      console.error('Failed to delete product:', error);
      toast.error("Couldn't delete product");
    } finally {
      setDeletingId(null)
    }
  };

  return (
    <div data-fills-screen className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        {loadError && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            <span>{loadError}</span>
            <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={() => setReloadToken(t => t + 1)}>Retry</Button>
          </div>
        )}
        <div data-tour="products-search" className="flex flex-wrap items-center gap-3">
          <div className="relative w-full min-w-[130px] max-w-xs sm:flex-1">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              aria-label="Search products"
              placeholder="Search products..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={categoryFilter} onValueChange={(v) => handleFilterChange({ category: v === 'all' ? undefined : (v ?? undefined) })}>
            <SelectTrigger aria-label="Filter by category" className="w-[140px] h-8 text-xs">
              {categoryFilter === 'all' ? 'All categories' : categoryFilter}
            </SelectTrigger>
            <SelectContent>
              {categories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat === 'all' ? 'All categories' : cat}</SelectItem>
              ))}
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
          <button
            type="button"
            aria-pressed={showActiveOnly}
            onClick={() => handleFilterChange({ active: showActiveOnly ? undefined : '1' })}
            className={cn(
              'flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium border transition-colors',
              showActiveOnly
                ? 'bg-surface text-foreground border-border'
                : 'text-muted-foreground border-border hover:bg-surface hover:text-foreground'
            )}
          >
            <span className={cn(
              'flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border transition-colors',
              showActiveOnly
                ? 'bg-foreground border-foreground text-background'
                : 'border-muted-foreground/40'
            )}>
              {showActiveOnly && <span className="text-xs">&#10003;</span>}
            </span>
            Active only
          </button>
          <div className="ml-auto flex items-center gap-2">
            <Popover>
              <PopoverTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1.5" title="Choose columns" aria-label={hiddenColumns.length ? `Choose columns, ${hiddenColumns.length} hidden` : 'Choose columns'} data-testid="product-columns" />}>
                <Columns3 className="size-3.5" aria-hidden="true" />
                {hiddenColumns.length > 0 && <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{hiddenColumns.length}</span>}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-52 p-2">
                <p className="px-2 pb-1 text-xs text-muted-foreground">Product name and actions always show.</p>
                {OPTIONAL_COLUMNS.map(col => (
                  <label key={col.key} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface">
                    <Checkbox
                      checked={show(col.key)}
                      onCheckedChange={(on) => updateHiddenColumns(on ? hiddenColumns.filter(k => k !== col.key) : [...hiddenColumns, col.key])}
                    />
                    {col.label}
                  </label>
                ))}
                {hiddenColumns.length > 0 && (
                  <button type="button" onClick={() => updateHiddenColumns([])} className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-emerald-700 hover:bg-emerald-50">Show all columns</button>
                )}
              </PopoverContent>
            </Popover>
            <Button variant="outline" size="sm" className="h-8" onClick={() => navigate('/combos')} data-testid="open-combos">
              Combos
            </Button>
            <DownloadButtons path="products" />
            <ImportButton type="products" className="gap-1.5 h-8" />
            <Button onClick={openCreate} size="sm" className="gap-1.5 h-8" data-testid="add-product-button">
              <PlusIcon className="h-3.5 w-3.5" />
              Add Product
            </Button>
          </div>
        </div>

        <KpiStrip items={[
          {
            label: 'Total products', value: productStats ? productStats.total : '—', icon: Package, tone: 'info',
            hint: productStats ? `${Math.max(productStats.total - productStats.active, 0)} inactive` : 'Could not load',
            onClick: () => handleFilterChange({ active: undefined, stock: undefined }),
            pressed: !showActiveOnly && stockFilter === 'all',
          },
          {
            label: 'Active', value: productStats ? productStats.active : '—', icon: CheckCircle2, tone: 'success',
            hint: productStats
              ? productStats.total - productStats.active === 0 ? 'All products active' : `${productStats.total - productStats.active} not active`
              : undefined,
            onClick: () => handleFilterChange({ active: showActiveOnly ? undefined : '1' }),
            pressed: showActiveOnly,
          },
          {
            label: 'Low stock', value: productStats ? productStats.lowStock : '—', icon: AlertCircle, tone: 'warning',
            hint: productStats && productStats.lowStock > 0 ? `of ${productStats.total} at or below reorder level` : undefined,
            hintTone: 'warning',
            onClick: () => handleFilterChange({ stock: stockFilter === 'low' ? undefined : 'low' }),
            pressed: stockFilter === 'low',
          },
        ]} />
      </div>

      <div className={cn('flex-1 overflow-y-auto min-h-0', pageSize === 10 && '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}>
        <div className="hidden md:block">
          <Card className="border-0 overflow-visible"><CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {show('image') && <TableHead className="w-[52px]">Image</TableHead>}
                  <TableHead>Product</TableHead>
                  {show('itemCode') && <TableHead>Item Code</TableHead>}
                  {show('category') && <TableHead>Category</TableHead>}
                  {show('brand') && <TableHead>Brand</TableHead>}
                  {show('stock') && <TableHead className="text-right">Stock</TableHead>}
                  {show('price') && <TableHead className="text-right">Price</TableHead>}
                  <TableHead data-tour="products-actions" className="text-right w-[140px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <TableRow className="text-center text-muted-foreground py-8">
                    <TableCell colSpan={columnCount}><div className="py-8"><Skeleton className="h-8 w-full" /></div></TableCell>
                  </TableRow>
                ) : filteredProducts.length === 0 ? (
                  <TableRow className="text-center text-muted-foreground py-8">
                    <TableCell colSpan={columnCount}><EmptyState icon={Package} title="No products found" size="sm" /></TableCell>
                  </TableRow>
                ) : filteredProducts.map((product) => (
                  <TableRow key={product.id} className="group [&>td]:py-1">
                    {show('image') && (<TableCell>
                      <button type="button" aria-label={`View ${product.name}`} className="w-8 h-8 rounded-md bg-muted overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background" onClick={() => viewProduct(product)}>
                        {product.imageUrls.length > 0 ? (
                          <ImageWithFallback src={product.imageUrls[0]} alt={product.name} className="w-full h-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground/40" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Package className="w-4 h-4 text-muted-foreground/40" /></div>
                        )}
                      </button>
                    </TableCell>)}
                    <TableCell>
                      <button type="button" className="font-medium text-foreground text-left hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background" onClick={() => viewProduct(product)}>{product.name}</button>
                      {product.productType === 'VARIABLE' && <Badge variant="outline" className="ml-2">Variable</Badge>}
                    </TableCell>
                    {show('itemCode') && <TableCell className="tabular-nums">{product.itemCode}</TableCell>}
                    {show('category') && <TableCell className="max-w-[200px] truncate" title={product.category}>{product.category}</TableCell>}
                    {show('brand') && <TableCell className={cn('max-w-[160px] truncate', !product.brand && 'text-muted-foreground')}>{product.brand || '—'}</TableCell>}
                    {show('stock') && <TableCell className={`text-right tabular-nums ${product.inventory?.isLowStock ? 'font-medium text-destructive' : ''}`}>{product.inventory ? product.inventory.availableQuantity : <span className="text-muted-foreground">—</span>}</TableCell>}
                    {show('price') && <TableCell className="text-right tabular-nums">LKR {product.price.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>}
                    <TableCell>
                      <div className="flex items-center justify-end gap-0.5">
                        <Button variant="ghost" size="icon-sm" aria-label={`View ${product.name}`} onClick={() => viewProduct(product)}><ExternalLinkIcon className="size-3.5" /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${product.name}`} onClick={() => navigate(`/products/${product.id}/edit`)}><Pencil className="size-3.5" /></Button>
                        {product.isActive ? (
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${product.name}`} onClick={() => setDeleteConfirmProduct(product)} className="text-muted-foreground hover:text-destructive"><Trash2Icon className="size-3.5" /></Button>
                        ) : (
                          <Button variant="ghost" size="icon-sm" aria-label={`Activate ${product.name}`} onClick={async () => { try { const updated = await productService.activateProduct(product.id); setProducts(prev => prev.map(p => p.id === updated.id ? updated : p)); toast.success(`“${updated.name}” activated`); } catch { toast.error("Couldn't activate product"); } }} className="text-emerald-600 hover:text-emerald-700"><CheckCircle2 className="size-3.5" /></Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </CardContent></Card>
        </div>

        <div className="space-y-3 md:hidden">
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}</div>
          ) : filteredProducts.length === 0 ? (
            <Card><CardContent className="p-4"><EmptyState icon={Package} title="No products found" size="sm" /></CardContent></Card>
          ) : filteredProducts.map((product) => (
            <Card key={product.id}>
              <CardContent className="p-3">
                <div className="flex items-start gap-3">
                  <button type="button" aria-label={`View ${product.name}`} className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted" onClick={() => viewProduct(product)}>
                    {product.imageUrls.length > 0 ? <ImageWithFallback src={product.imageUrls[0]} alt={product.name} className="h-full w-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground/40" /> : <div className="flex h-full w-full items-center justify-center"><Package className="h-4 w-4 text-muted-foreground/40" /></div>}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" className="min-w-0 text-left font-medium text-foreground hover:text-primary" onClick={() => viewProduct(product)}><span className="line-clamp-2">{product.name}</span></button>
                      <span className="shrink-0 text-sm font-medium tabular-nums">LKR {product.price.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="tabular-nums">{product.itemCode}</span>
                      {product.category && <span className="truncate">{product.category}</span>}
                      {product.productType === 'VARIABLE' && <Badge variant="outline">Variable</Badge>}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className={cn('text-xs tabular-nums', product.inventory?.isLowStock ? 'font-medium text-destructive' : 'text-muted-foreground')}>Stock: {product.inventory ? product.inventory.availableQuantity : '—'}</span>
                      <div className="flex items-center gap-0.5">
                        <Button variant="ghost" size="icon-sm" aria-label={`View ${product.name}`} onClick={() => viewProduct(product)}><ExternalLinkIcon className="size-3.5" /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${product.name}`} onClick={() => navigate(`/products/${product.id}/edit`)}><Pencil className="size-3.5" /></Button>
                        {product.isActive ? (
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${product.name}`} onClick={() => setDeleteConfirmProduct(product)} className="text-muted-foreground hover:text-destructive"><Trash2Icon className="size-3.5" /></Button>
                        ) : (
                          <Button variant="ghost" size="icon-sm" aria-label={`Activate ${product.name}`} onClick={async () => { try { const updated = await productService.activateProduct(product.id); setProducts(prev => prev.map(p => p.id === updated.id ? updated : p)); toast.success(`“${updated.name}” activated`); } catch { toast.error("Couldn't activate product"); } }} className="text-emerald-600 hover:text-emerald-700"><CheckCircle2 className="size-3.5" /></Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {!loading && (totalPages > 1 || pageSize !== 10) && (
        <div className="shrink-0 border-t border-border py-2 pr-12 flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center gap-3">
            <p>
              Showing {(currentPage - 1) * pageSize + 1}&ndash;{Math.min(currentPage * pageSize, totalElements)} of {totalElements}
            </p>
            <Select value={String(pageSize)} onValueChange={(v) => updateSearchParams({ size: v && v !== '10' ? v : undefined, page: undefined })}>
              <SelectTrigger aria-label="Rows per page" className="h-8 w-[110px] text-xs">{pageSize} per page</SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map(n => <SelectItem key={n} value={String(n)}>{n} per page</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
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
        </div>
      )}

      <Dialog open={!!deleteConfirmProduct} onOpenChange={(open) => { if (!open) setDeleteConfirmProduct(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteConfirmProduct?.name}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3">
            <Button variant="outline" disabled={!!deletingId} onClick={() => setDeleteConfirmProduct(null)}>Cancel</Button>
            <Button variant="destructive" disabled={!!deletingId} onClick={async () => {
              if (deleteConfirmProduct) {
                await handleDelete(deleteConfirmProduct.id);
                setDeleteConfirmProduct(null);
              }
            }}>{deletingId ? 'Deleting...' : 'Delete'}</Button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
