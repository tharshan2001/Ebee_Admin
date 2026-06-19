import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { productService, type ProductResponse, type UpdateProductRequest, type StockMovementResponse } from '../services/productService';
import { categoryService, type Category } from '../services/categoryService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { DiscountDetails } from '../components/DiscountDetails';
import { Package, Image, TrendingUp, Pencil, ArrowLeft, Upload, X, ExternalLink } from 'lucide-react';

export default function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategories, setActiveCategories] = useState<Category[]>([]);

  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([]);
  const [stockLoading, setStockLoading] = useState(false);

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

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([
      productService.getProductById(id),
      categoryService.getAll(),
    ]).then(([prod, cats]) => {
      setProduct(prod);
      setActiveCategories(cats);
    }).catch((err) => {
      console.error('[ProductDetails] Failed to load product:', err);
      setError('Failed to load product. It may have been deleted.');
    }).finally(() => setLoading(false));
  }, [id]);

  const startEditing = () => {
    if (!product) return;
    setFormData({
      name: product.name,
      itemCode: product.itemCode,
      category: product.category,
      price: product.price.toString(),
      costPrice: product.costPrice.toString(),
      description: product.description || '',
      maxDiscountType: product.maxDiscountType || '',
      maxDiscountValue: product.maxDiscountValue != null ? product.maxDiscountValue.toString() : '',
    });
    setImages([]);
    setUrlsToRemove([]);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setImages([]);
    setUrlsToRemove([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !product || submitting) return;
    setSubmitting(true);
    try {
      const baseData: Record<string, unknown> = {
        name: formData.name.trim(),
        category: formData.category.trim(),
        price: parseFloat(formData.price),
        costPrice: parseFloat(formData.costPrice),
        description: formData.description.trim(),
      };
      if (formData.maxDiscountType && formData.maxDiscountValue) {
        baseData.maxDiscountType = formData.maxDiscountType;
        baseData.maxDiscountValue = parseFloat(formData.maxDiscountValue);
      } else {
        baseData.maxDiscountType = null;
        baseData.maxDiscountValue = null;
      }

      const updateData: UpdateProductRequest = { ...baseData, itemCode: formData.itemCode.trim() };
      if (images.length > 0) updateData.images = images;
      if (urlsToRemove.length > 0) updateData.removeImageUrls = urlsToRemove;

      const updated = await productService.updateProduct(id, updateData);
      setProduct(updated);
      setEditing(false);
      toast.success('Product updated');
    } catch (err) {
      console.error('[ProductDetails] Failed to save:', err);
      toast.error('Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    if (!id || !product) return;
    try {
      await productService.deleteProduct(id);
      const updated = await productService.getProductById(id);
      setProduct(updated);
      toast.success('Product deactivated');
    } catch (err) {
      toast.error('Failed to deactivate product');
    }
  };

  const handleActivate = async () => {
    if (!id) return;
    try {
      const updated = await productService.activateProduct(id);
      setProduct(updated);
      toast.success('Product activated');
    } catch (err) {
      toast.error('Failed to activate product');
    }
  };

  const handleStockClick = () => {
    navigate(`/products?mode=stock&productId=${id}`);
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
          <div className="grid grid-cols-3 gap-4 mt-6">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Button variant="ghost" size="sm" onClick={() => window.close()}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Products
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Package className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{error || 'Product not found'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header bar */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <Button variant="ghost" size="sm" onClick={() => window.close()}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to Products
        </Button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0 py-4 space-y-4">

        {/* Product title + actions */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold text-foreground">{product.name}</h2>
                  <Badge
                    variant="outline"
                    className={product.isActive
                      ? 'border-brand-green/30 text-brand-green-deep text-[10px]'
                      : 'border-destructive/30 text-destructive text-[10px]'}
                  >
                    {product.isActive ? 'active' : 'inactive'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">Item Code: {product.itemCode}</p>
              </div>
              {!editing && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" onClick={startEditing}>
                    <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleStockClick}>
                    <Package className="h-3.5 w-3.5 mr-1" /> Stock
                  </Button>
                  {product.isActive ? (
                    <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={handleDeactivate}>
                      Deactivate
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" className="text-emerald-600 border-emerald-600/30 hover:bg-emerald-500/10" onClick={handleActivate}>
                      Activate
                    </Button>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {editing ? (
          /* ===== EDIT MODE ===== */
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Basic Information */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Basic Information</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Name *</label>
                    <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Item Code *</label>
                    <Input value={formData.itemCode} onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })} required className="text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Category *</label>
                    <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v ?? '' })}>
                      <SelectTrigger className="text-xs h-9"><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {activeCategories.map((cat) => (
                          <SelectItem key={cat.name} value={cat.name} className="text-xs">{cat.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Pricing */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Pricing</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Price (LKR) *</label>
                    <Input type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} required className="text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Cost Price (LKR) *</label>
                    <Input type="number" step="0.01" value={formData.costPrice} onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })} required className="text-xs" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Per-Order Discount Cap */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Per-Order Discount Cap</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Type</label>
                    <Select value={formData.maxDiscountType} onValueChange={(v) => setFormData({ ...formData, maxDiscountType: v ?? '' })}>
                      <SelectTrigger className="text-xs h-9"><SelectValue placeholder="Select type" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PERCENTAGE" className="text-xs">Percentage</SelectItem>
                        <SelectItem value="FIXED" className="text-xs">Fixed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Value</label>
                    <Input type="number" step="0.01" value={formData.maxDiscountValue} onChange={(e) => setFormData({ ...formData, maxDiscountValue: e.target.value })} className="text-xs" placeholder="Leave empty to clear" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Description */}
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Description</span>
                </div>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} placeholder="Product description..." className="text-xs" />
              </CardContent>
            </Card>

            {/* Images */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Image className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Images (max 10)</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(() => {
                    const existingUrls = product.imageUrls.filter(url => !urlsToRemove.includes(url));
                    const existingCount = existingUrls.length;
                    const totalCount = existingCount + images.length;

                    return Array.from({ length: 10 }).map((_, i) => {
                      const isExisting = i < existingCount;
                      const isNew = !isExisting && i < totalCount;

                      if (isExisting) {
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
                        );
                      }

                      if (isNew) {
                        const fileIdx = i - existingCount;
                        const file = images[fileIdx];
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
                        );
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
                      );
                    });
                  })()}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    const newFiles = Array.from(e.target.files || []);
                    const existingUrls = product.imageUrls.filter(url => !urlsToRemove.includes(url));
                    const existingCount = existingUrls.length;
                    const remaining = 10 - existingCount - images.length;
                    if (newFiles.length <= remaining) {
                      setImages([...images, ...newFiles]);
                    } else {
                      toast.error(`Maximum 10 images allowed. You can add ${remaining} more.`);
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </CardContent>
            </Card>

            {/* Form actions */}
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={cancelEditing}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Update Product'}
              </Button>
            </div>
          </form>
        ) : (
          /* ===== VIEW MODE ===== */
          <>
            {/* Images */}
            {product.imageUrls.length > 0 && (
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Image className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Images ({product.imageUrls.length})</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {product.imageUrls.map((url, idx) => (
                      <div key={idx} className="aspect-square rounded overflow-hidden border bg-muted">
                        <img src={url} alt="" className="w-full h-full object-contain" />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Basic Information */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Basic Information</span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Category</p>
                    <p className="text-sm font-medium">{product.category}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Status</p>
                    <Badge variant={product.isActive ? 'default' : 'destructive'} className={product.isActive ? 'bg-emerald-500/10 text-emerald-600 mt-0.5 text-[10px]' : 'mt-0.5 text-[10px]'}>
                      {product.isActive ? 'active' : 'inactive'}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Description</p>
                    <p className="text-sm text-foreground">{product.description || '—'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Pricing & Inventory */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Pricing &amp; Inventory</span>
                </div>
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Cost Price</p>
                    <p className="text-sm font-medium">LKR {product.costPrice}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Stock</p>
                    <p className="text-sm font-medium">{product.inventory?.quantity ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Available</p>
                    <p className="text-sm font-medium text-emerald-600">{product.inventory?.availableQuantity ?? '—'}</p>
                  </div>
                  {product.inventory && (
                    <>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Reserved</p>
                        <p className="text-sm font-medium text-amber-600">{product.inventory.reservedQuantity}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Low Stock</p>
                        <p className={`text-sm font-medium ${product.inventory.isLowStock ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {product.inventory.isLowStock ? 'Yes' : 'No'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
                <Separator />
                <DiscountDetails
                  price={product.price}
                  discountType={product.discountType}
                  discountValue={product.discountValue}
                  maxDiscountType={product.maxDiscountType}
                  maxDiscountValue={product.maxDiscountValue}
                />
              </CardContent>
            </Card>

            {/* Timestamps */}
            <Card>
              <CardContent className="p-4">
                <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
                  <div>
                    <span className="font-medium">Created:</span>{' '}
                    {new Date(product.createdAt).toLocaleString()}
                  </div>
                  <div>
                    <span className="font-medium">Updated:</span>{' '}
                    {new Date(product.updatedAt).toLocaleString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
