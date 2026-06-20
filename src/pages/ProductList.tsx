import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { productService, type ProductResponse, type StockMovementResponse, type UpdateProductRequest } from '../services/productService';
import { categoryService, type Category } from '../services/categoryService';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Pencil, Trash2, Search, Package, TrendingUp, History, Plus, CheckCircle2, ChevronLeft, ChevronRight, X, Image, Upload, FileText, AlertCircle, ExternalLink } from 'lucide-react';
import { Skeleton, SkeletonTable } from '@/components/ui/skeleton';
import { cn } from '../lib/utils';
import { DiscountDetails } from '../components/DiscountDetails';

const stockAdjustTypes = {
  IN: 'Stock In',
  OUT: 'Stock Out',
  ADJUSTMENT: 'Adjust',
  RETURN: 'Return',
  DAMAGE: 'Damaged',
  RESERVE: 'Reserve',
  RELEASE: 'Release',
} as const

export default function ProductList() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const categoryFilter = searchParams.get('category') || 'all'
  const stockFilter = searchParams.get('stock') || 'all'
  const showActiveOnly = searchParams.get('active') === '1'
  const mode = searchParams.get('mode')
  const productId = searchParams.get('productId')

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<ProductResponse | null>(null);
  const [activeCategories, setActiveCategories] = useState<Category[]>([]);
  const [productStats, setProductStats] = useState<{ total: number; active: number; lowStock: number }>({ total: 0, active: 0, lowStock: 0 });

  const [formData, setFormData] = useState({
    name: '',
    itemCode: '',
    category: '',
    price: '',
    costPrice: '',
    description: '',
    maxDiscountType: '',
    maxDiscountValue: '',
  });
  const [images, setImages] = useState<File[]>([]);
  const [urlsToRemove, setUrlsToRemove] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stockAdjust, setStockAdjust] = useState({
    quantity: '',
    movementType: 'IN' as keyof typeof stockAdjustTypes,
    notes: '',
  });
  const [stockAdjusting, setStockAdjusting] = useState(false);
  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([]);
  const [stockLoading, setStockLoading] = useState(false);

  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<ProductResponse | null>(null);
  const [productConfirm, setProductConfirm] = useState<{ action: 'activate' | 'deactivate'; product: ProductResponse } | null>(null);
  const [searchSku, setSearchSku] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pageSize = 10;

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
    const loadProducts = async () => {
      setLoading(true);
      try {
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
        console.error('Failed to load products:', error);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [showActiveOnly, currentPage, search]);

  useEffect(() => {
    productService.getProductStats()
      .then(setProductStats)
      .catch(() => setProductStats({ total: 0, active: 0, lowStock: 0 }));
  }, [products]);

  useEffect(() => {
    if (productId && mode && mode !== 'create') {
      productService.getProductById(productId).then(setSelectedProduct).catch(() => setSelectedProduct(null))
    } else {
      setSelectedProduct(null)
    }
  }, [productId, mode])

  useEffect(() => {
    if (mode === 'stock' && selectedProduct) {
      setStockAdjust({ quantity: '', movementType: 'IN', notes: '' });
      setStockLoading(true);
      productService.getStockHistory(selectedProduct.id)
        .then(setStockHistory)
        .catch(() => setStockHistory([]))
        .finally(() => setStockLoading(false));
    }
  }, [mode, selectedProduct?.id])

  const categories = useMemo(() => {
    const cats = new Set(products.map(p => p.category));
    return ['all', ...Array.from(cats)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    let result = products;
    if (categoryFilter !== 'all') result = result.filter(p => p.category === categoryFilter);
    if (stockFilter === 'low') result = result.filter(p => p.inventory?.isLowStock);
    else if (stockFilter === 'out') result = result.filter(p => !p.inventory?.quantity);
    else if (stockFilter === 'in') result = result.filter(p => p.inventory?.quantity && !p.inventory?.isLowStock);
    return result;
  }, [products, categoryFilter, stockFilter]);

  const totalPages = totalPagesState;

  const buildListParams = () => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (currentPage > 1) p.set('page', String(currentPage))
    if (categoryFilter !== 'all') p.set('category', categoryFilter)
    if (stockFilter !== 'all') p.set('stock', stockFilter)
    if (showActiveOnly) p.set('active', '1')
    return p.toString()
  }

  const viewProduct = (product: ProductResponse) => {
    navigate(`/products?mode=view&productId=${product.id}&${buildListParams()}`)
  }

  const openCreate = () => {
    setFormData({ name: '', itemCode: '', category: '', price: '', costPrice: '', description: '', maxDiscountType: '', maxDiscountValue: '' });
    setImages([]);
    categoryService.getAll().then(setActiveCategories).catch(() => {});
    navigate(`/products?mode=create&${buildListParams()}`)
  }

  const openEdit = () => {
    if (!selectedProduct) return
    setFormData({
      name: selectedProduct.name,
      itemCode: selectedProduct.itemCode,
      category: selectedProduct.category,
      price: selectedProduct.price.toString(),
      costPrice: selectedProduct.costPrice.toString(),
      description: selectedProduct.description || '',
      maxDiscountType: selectedProduct.maxDiscountType || '',
      maxDiscountValue: selectedProduct.maxDiscountValue != null ? selectedProduct.maxDiscountValue.toString() : '',
    });
    setImages([]);
    setUrlsToRemove([]);
    categoryService.getAll().then(setActiveCategories).catch(() => {});
    navigate(`/products?mode=edit&productId=${selectedProduct.id}&${buildListParams()}`)
  }

  const openStock = () => {
    if (!selectedProduct) return
    navigate(`/products?mode=stock&productId=${selectedProduct.id}&${buildListParams()}`)
  }

  const closeModal = () => {
    navigate(`/products?${buildListParams()}`)
  }

  const handleSearchChange = (value: string) => {
    updateSearchParams({ search: value || undefined, page: undefined })
  }

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const handleFilterChange = (updates: Record<string, string | undefined>) => {
    updateSearchParams({ ...updates, page: undefined })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const baseData: Record<string, unknown> = {
        name: formData.name.trim(),
        category: formData.category.trim(),
        price: parseFloat(formData.price),
        costPrice: parseFloat(formData.costPrice),
        description: formData.description.trim(),
      };
      // Attach max-discount cap if both type and value are provided.
      // Empty value clears the cap (admin can clear an existing max discount).
      if (formData.maxDiscountType && formData.maxDiscountValue) {
        baseData.maxDiscountType = formData.maxDiscountType;
        baseData.maxDiscountValue = parseFloat(formData.maxDiscountValue);
      } else if (mode === 'edit') {
        // Allow clearing an existing max discount in edit mode by submitting empty
        baseData.maxDiscountType = null;
        baseData.maxDiscountValue = null;
      }

      if (mode === 'edit' && productId) {
        const updateData: UpdateProductRequest = { ...baseData, itemCode: formData.itemCode.trim() };
        if (images && images.length > 0) updateData.images = images;
        if (urlsToRemove.length > 0) updateData.removeImageUrls = urlsToRemove;
        await productService.updateProduct(productId, updateData);
        toast.success('Product updated');
      } else {
        const createData = { ...baseData, itemCode: formData.itemCode.trim() };
        if (images && images.length > 0) (createData as any).images = images;
        await productService.createProduct(createData);
        toast.success('Product created');
      }

      setFormData({ name: '', itemCode: '', category: '', price: '', costPrice: '', description: '', maxDiscountType: '', maxDiscountValue: '' });
      setImages([]);
      setUrlsToRemove([]);

      const params = { page: currentPage - 1, size: pageSize, search: search || undefined };
      const pageData = search
        ? await productService.getAllProductsPaginated(params)
        : showActiveOnly
          ? await productService.getActiveProductsPaginated(params)
          : await productService.getAllProductsPaginated(params);
      setProducts(pageData.content);
      setTotalElements(pageData.totalElements);
      setTotalPagesState(pageData.totalPages);
      closeModal()
    } catch (error) {
      console.error('[Products] Failed to save product:', error);
      toast.error('Failed to save product. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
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
      toast.error('Failed to delete product');
    }
  };

  const handleSearchBySku = async () => {
    if (!searchSku) return;
    try {
      const product = await productService.getProductByItemCode(searchSku);
      navigate(`/products?mode=view&productId=${product.id}&${buildListParams()}`)
    } catch {
      toast.error('Product not found');
    }
  };

  const handleStockAdjust = async () => {
    if (!selectedProduct || !stockAdjust.quantity || parseInt(stockAdjust.quantity) <= 0) return;

    const qty = parseInt(stockAdjust.quantity);

    setStockAdjusting(true);
    try {
      if (stockAdjust.movementType === 'RESERVE') {
        await productService.reserveStock(selectedProduct.id, qty);
        toast.success('Stock reserved');
      } else if (stockAdjust.movementType === 'RELEASE') {
        await productService.releaseReservedStock(selectedProduct.id, qty);
        toast.success('Reserved stock released');
      } else {
        const quantityChange = ['OUT', 'RETURN', 'DAMAGE'].includes(stockAdjust.movementType) ? -qty : qty;
        await productService.adjustStock({
          productId: selectedProduct.id,
          quantityChange,
          movementType: stockAdjust.movementType as 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE',
          notes: stockAdjust.notes || undefined,
        });
        toast.success('Stock adjusted');
      }

      const updated = await productService.getProductById(selectedProduct.id);
      setSelectedProduct(updated);
      const history = await productService.getStockHistory(selectedProduct.id);
      setStockHistory(history);
      setStockAdjust({ quantity: '', movementType: 'IN', notes: '' });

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
      console.error('Failed:', error);
      toast.error('Failed to update stock. Please try again.');
    } finally {
      setStockAdjusting(false);
    }
  };

  const showCreateModal = mode === 'create'
  const showViewDialog = mode === 'view' && !!selectedProduct
  const showEditModal = mode === 'edit' && !!selectedProduct
  const showStockModal = mode === 'stock' && !!selectedProduct

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={categoryFilter} onValueChange={(v) => handleFilterChange({ category: v === 'all' ? undefined : v })}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat === 'all' ? 'All' : cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={stockFilter} onValueChange={(v) => handleFilterChange({ stock: v === 'all' ? undefined : v })}>
            <SelectTrigger className="w-[120px] h-8 text-xs">
              <SelectValue placeholder="Stock" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="in">In Stock</SelectItem>
              <SelectItem value="low">Low Stock</SelectItem>
              <SelectItem value="out">Out of Stock</SelectItem>
            </SelectContent>
          </Select>
          <button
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
              {showActiveOnly && <span className="text-[9px]">&#10003;</span>}
            </span>
            Active
          </button>
          <div className="ml-auto">
            <Button onClick={openCreate} size="sm" className="gap-1.5 h-8" data-testid="add-product-button">
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </Button>
          </div>
        </div>

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <motion.div>
            <MetricCard icon={Package} iconColor="bg-blue-500/60 text-blue-600" label="Total Products" value={productStats.total} />
          </motion.div>
          <motion.div>
            <MetricCard icon={CheckCircle2} iconColor="bg-emerald-500/60 text-emerald-600" label="Active" value={productStats.active} />
          </motion.div>
          <motion.div>
            <MetricCard icon={AlertCircle} iconColor="bg-destructive/60 text-destructive" label="Low Stock" value={productStats.lowStock} />
          </motion.div>
        </motion.div>
      </div>

      <Dialog open={showCreateModal || showEditModal} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-y-auto max-h-[90vh]" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">{showEditModal ? 'Edit Product' : 'Create Product'}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">{showEditModal ? 'Update product details and images' : 'Fill in the product details below'}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-4 space-y-3">

            {/* Basic Information */}
            <section>
              <div className="flex items-center gap-2 mb-2">
                <Package className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Basic Information</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor="name" className="text-[11px] text-muted-foreground mb-1 block">Name *</Label>
                  <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required placeholder="Product name" className="h-7 text-xs" data-testid="product-name" />
                </div>
                <div>
                  <Label htmlFor="itemCode" className="text-[11px] text-muted-foreground mb-1 block">Item Code *</Label>
                  <Input id="itemCode" value={formData.itemCode} onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })} required disabled={showEditModal} placeholder="e.g., PRD-001" className="h-7 text-xs" data-testid="product-item-code" />
                </div>
                <div>
                  <Label htmlFor="category" className="text-[11px] text-muted-foreground mb-1 block">Category *</Label>
                  <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                    <SelectTrigger className="h-7 text-xs" data-testid="product-category">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeCategories.map(cat => (
                        <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            <Separator />

            {/* Pricing */}
            <section>
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Pricing</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="price" className="text-[11px] text-muted-foreground mb-1 block">Price (LKR) *</Label>
                  <Input id="price" type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} required placeholder="0.00" className="h-7 text-xs" data-testid="product-price" />
                </div>
                <div>
                  <Label htmlFor="costPrice" className="text-[11px] text-muted-foreground mb-1 block">Cost Price (LKR) *</Label>
                  <Input id="costPrice" type="number" step="0.01" value={formData.costPrice} onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })} required placeholder="0.00" className="h-7 text-xs" data-testid="product-cost-price" />
                </div>
              </div>
            </section>

            <Separator />

            {/* Per-Order Discount Cap */}
            <section>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Per-Order Discount Cap</span>
                <span className="text-[10px] text-muted-foreground/70">(optional)</span>
              </div>
              <p className="text-[11px] text-muted-foreground mb-2">
                When set, admin can apply a per-item discount (up to this cap) at order time.
                Leave empty to disallow per-order discounts.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="maxDiscountType" className="text-[11px] text-muted-foreground mb-1 block">Type</Label>
                  <Select
                    value={formData.maxDiscountType || '_none'}
                    onValueChange={(v) => setFormData({ ...formData, maxDiscountType: v === '_none' ? '' : v, maxDiscountValue: v === '_none' ? '' : formData.maxDiscountValue })}
                  >
                    <SelectTrigger className="h-7 text-xs" data-testid="product-max-discount-type">
                      <SelectValue placeholder="No cap" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">No cap</SelectItem>
                      <SelectItem value="PERCENTAGE">PERCENTAGE</SelectItem>
                      <SelectItem value="FIXED">FIXED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="maxDiscountValue" className="text-[11px] text-muted-foreground mb-1 block">
                    Max Value {formData.maxDiscountType === 'PERCENTAGE' ? '(%)' : formData.maxDiscountType === 'FIXED' ? '(LKR)' : ''}
                  </Label>
                  <Input
                    id="maxDiscountValue"
                    type="number"
                    step={formData.maxDiscountType === 'PERCENTAGE' ? '1' : '0.01'}
                    min="0"
                    max={formData.maxDiscountType === 'PERCENTAGE' ? '100' : undefined}
                    value={formData.maxDiscountValue}
                    onChange={(e) => setFormData({ ...formData, maxDiscountValue: e.target.value })}
                    disabled={!formData.maxDiscountType}
                    placeholder={formData.maxDiscountType ? 'e.g. 20' : 'select type first'}
                    className="h-7 text-xs"
                    data-testid="product-max-discount-value"
                  />
                </div>
              </div>
            </section>

            <Separator />

            {/* Description */}
            <section>
              <div className="flex items-center gap-2 mb-2">
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Description</span>
              </div>
              <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={1} placeholder="Product description..." className="text-xs min-h-[28px]" />
            </section>

            <Separator />

            {/* Images */}
            <section>
              <div className="flex items-center gap-2 mb-2">
                <Image className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Images (max 10)</span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {(() => {
                  const existingUrls = showEditModal && selectedProduct
                    ? selectedProduct.imageUrls.filter(url => !urlsToRemove.includes(url))
                    : []
                  const existingCount = existingUrls.length
                  const totalCount = existingCount + images.length

                  return Array.from({ length: 10 }).map((_, i) => {
                    const isExisting = i < existingCount
                    const isNew = !isExisting && i < totalCount

                    if (isExisting) {
                      const isRemoving = selectedProduct?.imageUrls.includes(existingUrls[i]) && urlsToRemove.includes(existingUrls[i])
                      return (
                        <div key={`existing-${i}`} className="relative aspect-square rounded overflow-hidden border bg-muted group">
                          <img src={existingUrls[i]} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setUrlsToRemove([...urlsToRemove, existingUrls[i]])}
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-destructive text-white rounded-full text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/80"
                            title="Remove image"
                          >
                            &times;
                          </button>
                          <span className="absolute bottom-0.5 left-0.5 bg-black/60 text-[8px] text-white px-1 py-0.5 rounded">Existing</span>
                        </div>
                      )
                    }

                    if (isNew) {
                      const fileIdx = i - existingCount
                      const file = images[fileIdx]
                      return (
                        <div key={`new-${i}`} className="relative aspect-square rounded overflow-hidden border bg-muted group">
                          <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setImages(images.filter((_, fi) => fi !== fileIdx))}
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 text-white rounded-full text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                          >
                            &times;
                          </button>
                        </div>
                      )
                    }

                    return (
                      <button
                        type="button"
                        key={`empty-${i}`}
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-0.5 hover:border-primary/50 hover:bg-muted/30 transition-colors"
                      >
                        <Upload className="h-3.5 w-3.5 text-muted-foreground/40" />
                        <span className="text-[8px] text-muted-foreground/40">Slot {i + 1}</span>
                      </button>
                    )
                  })
                })()}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => {
                  const newFiles = Array.from(e.target.files || [])
                  const existingUrls = showEditModal && selectedProduct
                    ? selectedProduct.imageUrls.filter(url => !urlsToRemove.includes(url))
                    : []
                  const existingCount = existingUrls.length
                  const remaining = 10 - existingCount - images.length
                  if (newFiles.length <= remaining) {
                    setImages([...images, ...newFiles])
                  } else {
                    toast.error(`Maximum 10 images allowed. You can add ${remaining} more.`)
                  }
                  e.target.value = ''
                }}
                className="hidden"
              />
            </section>

          </form>

          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button type="button" variant="ghost" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} onClick={handleSubmit} data-testid="product-submit">
              {submitting ? 'Saving...' : showEditModal ? 'Update Product' : 'Create Product'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showViewDialog} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">{selectedProduct?.name}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Item Code: {selectedProduct?.itemCode}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {selectedProduct && (
            <div className="px-6 py-4 space-y-3">

              {/* Images */}
              {selectedProduct.imageUrls.length > 0 && (
                <section>
                  <div className="flex items-center gap-2 mb-2">
                    <Image className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Images ({selectedProduct.imageUrls.length})</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {selectedProduct.imageUrls.map((url, idx) => (
                      <div key={idx} className="aspect-square rounded overflow-hidden border bg-muted">
                        <img src={url} alt="" className="w-full h-full object-contain" />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <Separator />

              {/* Basic Information */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Basic Information</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Category</p>
                    <p className="text-xs font-medium">{selectedProduct.category}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Status</p>
                    <Badge variant={selectedProduct.isActive ? 'default' : 'destructive'} className={selectedProduct.isActive ? 'bg-emerald-500/10 text-emerald-600 mt-0.5' : 'mt-0.5'}>
                      {selectedProduct.isActive ? 'active' : 'inactive'}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Description</p>
                    <p className="text-xs text-foreground">{selectedProduct.description || '—'}</p>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Pricing & Inventory */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="h-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Pricing &amp; Inventory</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Cost Price</p>
                    <p className="text-xs font-medium">LKR {selectedProduct.costPrice}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Stock</p>
                    <p className="text-xs font-medium">{selectedProduct.inventory?.quantity ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Available</p>
                    <p className="text-xs font-medium text-emerald-600">{selectedProduct.inventory?.availableQuantity ?? '—'}</p>
                  </div>
                  {selectedProduct.inventory && (
                    <>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Reserved</p>
                        <p className="text-xs font-medium text-amber-600">{selectedProduct.inventory.reservedQuantity}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Low Stock</p>
                        <p className={`text-xs font-medium ${selectedProduct.inventory.isLowStock ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {selectedProduct.inventory.isLowStock ? 'Yes' : 'No'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
                <Separator className="my-3" />
                <DiscountDetails
                  price={selectedProduct.price}
                  discountType={selectedProduct.discountType}
                  discountValue={selectedProduct.discountValue}
                  maxDiscountType={selectedProduct.maxDiscountType}
                  maxDiscountValue={selectedProduct.maxDiscountValue}
                />
              </section>

              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => window.open(`/products/${selectedProduct?.id}`, '_blank', 'noopener,noreferrer')}>
                  <ExternalLink /> Open Page
                </Button>
                <Button size="sm" onClick={openEdit}>
                  <Pencil /> Edit
                </Button>
                <Button size="sm" variant="secondary" onClick={openStock}>
                  <Package /> Manage Stock
                </Button>
                {selectedProduct.isActive ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => setProductConfirm({ action: 'deactivate', product: selectedProduct })}
                  >
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-emerald-600 border-emerald-600/30 hover:bg-emerald-500/10"
                    onClick={() => setProductConfirm({ action: 'activate', product: selectedProduct })}
                  >
                    Activate
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showStockModal} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
              {selectedProduct?.name}
            </DialogTitle>
            {selectedProduct && (
              <DialogDescription>
                Item Code: {selectedProduct.itemCode} &middot; {selectedProduct.category}
              </DialogDescription>
            )}
          </DialogHeader>

          {selectedProduct && (
            <div className="flex flex-col min-h-0 max-h-[65vh]">
              <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-4 gap-2">
                <motion.div>
                <Card>
                  <CardContent className="p-2.5 text-center">
                    <p className="text-xl font-bold text-foreground">{selectedProduct.inventory?.quantity || 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Total</p>
                  </CardContent>
                </Card>
                </motion.div>
                <motion.div>
                <Card>
                  <CardContent className="p-2.5 text-center">
                    <p className="text-xl font-bold text-emerald-600">{selectedProduct.inventory?.availableQuantity || 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Available</p>
                  </CardContent>
                </Card>
                </motion.div>
                <motion.div>
                <Card>
                  <CardContent className="p-2.5 text-center">
                    <p className="text-xl font-bold text-amber-600">{selectedProduct.inventory?.reservedQuantity || 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Reserved</p>
                  </CardContent>
                </Card>
                </motion.div>
                <motion.div>
                <Card>
                  <CardContent className={`p-2.5 text-center ${selectedProduct.inventory?.isLowStock ? 'bg-destructive/5' : ''}`}>
                    <p className={`text-xl font-bold ${selectedProduct.inventory?.isLowStock ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {selectedProduct.inventory?.isLowStock ? 'Low Stock' : 'OK'}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Status</p>
                  </CardContent>
                </Card>
                </motion.div>
              </motion.div>

              <div className="border-t pt-3 mt-3">
                <h3 className="text-sm font-semibold mb-2">Adjust Stock</h3>
                <div className="flex gap-2 items-end">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Type</Label>
                    <Select value={stockAdjust.movementType} onValueChange={(value) => setStockAdjust({ ...stockAdjust, movementType: value as keyof typeof stockAdjustTypes })}>
                      <SelectTrigger className="w-32" data-testid="stock-movement-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="IN">Stock In</SelectItem>
                        <SelectItem value="OUT">Stock Out</SelectItem>
                        <SelectItem value="ADJUSTMENT">Adjustment</SelectItem>
                        <SelectItem value="RETURN">Return</SelectItem>
                        <SelectItem value="DAMAGE">Damaged</SelectItem>
                        <SelectItem value="RESERVE">Reserve</SelectItem>
                        <SelectItem value="RELEASE">Release</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Qty</Label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="0"
                      value={stockAdjust.quantity}
                      onChange={(e) => setStockAdjust({ ...stockAdjust, quantity: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && handleStockAdjust()}
                      className="w-20"
                      data-testid="stock-quantity"
                    />
                  </div>
                  <Button onClick={handleStockAdjust} disabled={stockAdjusting} className="shrink-0" data-testid="stock-apply">
                    {stockAdjusting ? (
                      <span className="flex items-center gap-1"><span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" /> Apply</span>
                    ) : (
                      <><Plus className="h-4 w-4" /> Apply</>
                    )}
                  </Button>
                </div>
                <div className="mt-2">
                  <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Reason for adjustment..."
                      value={stockAdjust.notes}
                      onChange={(e) => setStockAdjust({ ...stockAdjust, notes: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && handleStockAdjust()}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t pt-3 mt-3 flex flex-col min-h-0 flex-1">
                <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-muted-foreground" />
                  Stock History
                </h3>
                {stockLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))}
                  </div>
                ) : stockHistory.length === 0 ? (
                  <div className="text-center py-6">
                    <Package className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                    <EmptyState icon={History} title="No stock history yet" size="sm" />
                  </div>
                ) : (
                  <div className="space-y-1 overflow-y-auto min-h-0 pr-1">
                    {stockHistory.map((movement) => {
                      const isIn = movement.quantityChange > 0
                      const typeLabel = stockAdjustTypes[movement.movementType as keyof typeof stockAdjustTypes] || movement.movementType
                      return (
                        <div key={movement.id} className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm hover:bg-muted transition-colors">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`font-medium tabular-nums shrink-0 ${isIn ? 'text-emerald-600' : 'text-destructive'}`}>
                              {isIn ? '+' : ''}{movement.quantityChange}
                            </span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4.5 font-normal shrink-0">
                              {typeLabel}
                            </Badge>
                            {movement.notes && (
                              <span className="text-muted-foreground text-xs truncate">{movement.notes}</span>
                            )}
                          </div>
                          <div className="text-right text-xs text-muted-foreground shrink-0 ml-3">
                            <p>{movement.createdByName}</p>
                            <p className="text-[11px]">{new Date(movement.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible"><CardContent className="p-0">
          <Table>
            <TableHeader>
              <tr>
                <TableHead className="w-[60px]">Image</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Item Code</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right w-[140px]">Actions</TableHead>
              </tr>
            </TableHeader>
            <tbody className="[&_tr:last-child]:border-0">
              {loading ? (
                <tr className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                  <TableCell colSpan={8}><div className="py-8"><Skeleton className="h-8 w-full" /></div></TableCell>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                  <TableCell colSpan={8}><EmptyState icon={Package} title="No products found" size="sm" /></TableCell>
                </tr>
              ) : filteredProducts.map((product) => (
                <tr key={product.id} className="group border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                  <TableCell>
                    <div
                      className="w-10 h-10 rounded-md bg-muted overflow-hidden cursor-pointer"
                      onClick={() => viewProduct(product)}
                    >
                      {product.imageUrls.length > 0 ? (
                        <img src={product.imageUrls[0]} alt={product.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="w-4 h-4 text-muted-foreground/40" />
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className="font-medium text-foreground cursor-pointer hover:text-primary transition-colors"
                      onClick={() => viewProduct(product)}
                    >
                      {product.name}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">{product.itemCode}</TableCell>
                  <TableCell>{product.category}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    LKR {product.price.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={product.inventory?.isLowStock ? 'text-destructive font-medium' : ''}>
                      {product.inventory?.quantity || 0}
                      {product.inventory?.isLowStock && <span className="text-destructive text-xs ml-1">Low</span>}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}
                    >
                      {product.isActive ? 'active' : 'inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon-sm" onClick={() => viewProduct(product)}>
                        <ExternalLink className="size-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => navigate(`/products?mode=stock&productId=${product.id}&${buildListParams()}`)} data-testid="manage-stock-button">
                        <Package className="size-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => {
                        setFormData({
                          name: product.name,
                          itemCode: product.itemCode,
                          category: product.category,
                          price: product.price.toString(),
                          costPrice: product.costPrice.toString(),
                          description: product.description || '',
                        });
                        setImages([]);
                        categoryService.getAll().then(setActiveCategories).catch(() => {});
                        navigate(`/products?mode=edit&productId=${product.id}&${buildListParams()}`)
                      }}>
                        <Pencil className="size-3.5" />
                      </Button>
                      {product.isActive ? (
                        <Button variant="ghost" size="icon-sm" onClick={() => setDeleteConfirmProduct(product)} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="icon-sm" onClick={async () => {
                          try {
                            const updated = await productService.activateProduct(product.id);
                            setProducts(prev => prev.map(p => p.id === updated.id ? updated : p));
                            toast.success(`"${updated.name}" activated`);
                          } catch { toast.error('Failed to activate product'); }
                        }} className="text-emerald-600 hover:text-emerald-700">
                          <CheckCircle2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardContent></Card>
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * pageSize + 1}&ndash;{Math.min(currentPage * pageSize, totalElements)} of {totalElements}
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

      <Dialog open={!!deleteConfirmProduct} onOpenChange={(open) => { if (!open) setDeleteConfirmProduct(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteConfirmProduct?.name}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteConfirmProduct(null)}>Cancel</Button>
            <Button variant="destructive" onClick={async () => {
              if (deleteConfirmProduct) {
                await handleDelete(deleteConfirmProduct.id);
                setDeleteConfirmProduct(null);
              }
            }}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!productConfirm} onOpenChange={(open) => { if (!open) setProductConfirm(null); }}>
        {productConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {productConfirm.action === 'deactivate' ? 'Deactivate Product' : 'Activate Product'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {productConfirm.action === 'deactivate'
                  ? `Are you sure you want to deactivate "${productConfirm.product.name}"?`
                  : `Are you sure you want to activate "${productConfirm.product.name}"?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant={productConfirm.action === 'deactivate' ? 'destructive' : 'default'} onClick={async () => {
                try {
                  let updated: ProductResponse;
                  if (productConfirm.action === 'deactivate') {
                    await productService.deactivateProduct(productConfirm.product.id);
                    updated = await productService.getProductById(productConfirm.product.id);
                  } else {
                    updated = await productService.activateProduct(productConfirm.product.id);
                  }
                  setProducts(prev => prev.map(p => p.id === updated.id ? updated : p));
                  setSelectedProduct(updated);
                  toast.success(`"${updated.name}" ${productConfirm.action === 'deactivate' ? 'deactivated' : 'activated'}`);
                } catch {
                  toast.error(`Failed to ${productConfirm.action} product`);
                } finally {
                  setProductConfirm(null);
                }
              }}>
                {productConfirm.action === 'deactivate' ? 'Deactivate' : 'Activate'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
