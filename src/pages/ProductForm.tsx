import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { productService, type ProductResponse, type UpdateProductRequest, type ProductSpecification } from '../services/productService'
import { categoryService, type Category } from '../services/categoryService'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Package, TrendingUp, FileText, Image, Upload, ArrowLeft, Plus, X, GripVertical } from 'lucide-react'

export default function ProductForm() {
  const navigate = useNavigate()
  const { productId } = useParams()
  const [searchParams] = useSearchParams()
  const isEdit = !!productId

  const [selectedProduct, setSelectedProduct] = useState<ProductResponse | null>(null)
  const [activeCategories, setActiveCategories] = useState<Category[]>([])
  const [loadingProduct, setLoadingProduct] = useState(isEdit)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    itemCode: '',
    category: '',
    price: '',
    costPrice: '',
    description: '',
    maxDiscountType: '',
    maxDiscountValue: '',
  })
  const [images, setImages] = useState<File[]>([])
  const [urlsToRemove, setUrlsToRemove] = useState<string[]>([])
  const [specifications, setSpecifications] = useState<ProductSpecification[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    categoryService.getAll().then(setActiveCategories).catch(() => {})
  }, [])

  useEffect(() => {
    if (!productId) return
    let cancelled = false
    productService.getProductById(productId).then(prod => {
      if (cancelled) return
      setSelectedProduct(prod)
      setFormData({
        name: prod.name,
        itemCode: prod.itemCode,
        category: prod.category,
        price: prod.price.toString(),
        costPrice: prod.costPrice.toString(),
        description: prod.description || '',
        maxDiscountType: prod.maxDiscountType || '',
        maxDiscountValue: prod.maxDiscountValue != null ? prod.maxDiscountValue.toString() : '',
      })
      setSpecifications(prod.specifications || [])
    }).catch(() => {
      if (!cancelled) toast.error('Product not found')
      navigate('/products', { replace: true })
    }).finally(() => {
      if (!cancelled) setLoadingProduct(false)
    })
    return () => { cancelled = true }
  }, [productId, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      const baseData: Record<string, unknown> = {
        name: formData.name.trim(),
        category: formData.category.trim(),
        price: parseFloat(formData.price),
        costPrice: parseFloat(formData.costPrice),
        description: formData.description.trim(),
      }
      if (formData.maxDiscountType && formData.maxDiscountValue) {
        baseData.maxDiscountType = formData.maxDiscountType
        baseData.maxDiscountValue = parseFloat(formData.maxDiscountValue)
      } else if (isEdit) {
        baseData.maxDiscountType = null
        baseData.maxDiscountValue = null
      }

      if (isEdit && productId) {
        const updateData: UpdateProductRequest = { ...baseData, itemCode: formData.itemCode.trim() }
        if (images.length > 0) updateData.images = images
        if (urlsToRemove.length > 0) updateData.removeImageUrls = urlsToRemove
        if (specifications.length > 0) updateData.specifications = specifications
        await productService.updateProduct(productId, updateData)
        toast.success('Product updated')
      } else {
        const createData = { ...baseData, itemCode: formData.itemCode.trim(), specifications }
        if (images.length > 0) (createData as Record<string, unknown>).images = images
        await productService.createProduct(createData)
        toast.success('Product created')
      }

      navigate(`/products?${searchParams.toString()}`, { replace: true })
    } catch (error) {
      console.error('[ProductForm] Failed to save product:', error)
      toast.error('Failed to save product. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || [])
    const existingUrls = isEdit && selectedProduct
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
  }

  if (loadingProduct) {
    return (
      <div className="flex items-center justify-center h-48">
        <p className="text-sm text-muted-foreground">Loading product...</p>
      </div>
    )
  }

  const existingUrls = isEdit && selectedProduct
    ? selectedProduct.imageUrls.filter(url => !urlsToRemove.includes(url))
    : []
  const existingCount = existingUrls.length
  const totalImageCount = existingCount + images.length
  const emptySlots = Math.max(10 - totalImageCount, 0)

  return (
    <div className="h-full flex flex-col">
      {/* Fixed header */}
      <div className="flex items-center gap-3 mb-4 shrink-0">
        <Button variant="ghost" size="icon" className="size-8" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            {isEdit ? 'Edit Product' : 'Create Product'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isEdit ? 'Update product details and images' : 'Fill in the product details below'}
          </p>
        </div>
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 overflow-y-auto min-h-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4 pb-4">
          {/* Basic Information */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Basic Information</span>
            </div>
            <div className="space-y-3">
              <div>
                <Label htmlFor="name" className="text-sm text-foreground mb-1.5 block">Name *</Label>
                <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required placeholder="Product name" className="h-9 text-sm" data-testid="product-name" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="itemCode" className="text-sm text-foreground mb-1.5 block">Item Code *</Label>
                  <Input id="itemCode" value={formData.itemCode} onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })} required placeholder="e.g., PRD-001" className="h-9 text-sm" data-testid="product-item-code" />
                </div>
                <div>
                  <Label htmlFor="category" className="text-sm text-foreground mb-1.5 block">Category *</Label>
                  <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                    <SelectTrigger className="h-9 text-sm" data-testid="product-category">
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
            </div>
          </section>

          {/* Pricing */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pricing</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="price" className="text-sm text-foreground mb-1.5 block">Price (LKR) *</Label>
                <Input id="price" type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} required placeholder="0.00" className="h-9 text-sm" data-testid="product-price" />
              </div>
              <div>
                <Label htmlFor="costPrice" className="text-sm text-foreground mb-1.5 block">Cost Price (LKR) *</Label>
                <Input id="costPrice" type="number" step="0.01" value={formData.costPrice} onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })} required placeholder="0.00" className="h-9 text-sm" data-testid="product-cost-price" />
              </div>
            </div>
          </section>

          {/* Discount Cap */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Per-Order Discount Cap</span>
              <span className="text-xs text-muted-foreground/70">(optional)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="maxDiscountType" className="text-sm text-foreground mb-1.5 block">Type</Label>
                <Select
                  value={formData.maxDiscountType || '_none'}
                  onValueChange={(v) => setFormData({ ...formData, maxDiscountType: v === '_none' ? '' : v, maxDiscountValue: v === '_none' ? '' : formData.maxDiscountValue })}
                >
                  <SelectTrigger className="h-9 text-sm" data-testid="product-max-discount-type">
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
                <Label htmlFor="maxDiscountValue" className="text-sm text-foreground mb-1.5 block">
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
                  className="h-9 text-sm"
                  data-testid="product-max-discount-value"
                />
              </div>
            </div>
          </section>

          {/* Description */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Description</span>
            </div>
            <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} placeholder="Product description..." className="text-sm" />
          </section>

          {/* Images */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <Image className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Images</span>
              <span className="text-xs text-muted-foreground/70">(max 10)</span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: totalImageCount + emptySlots }).map((_, i) => {
                const isExisting = i < existingCount
                const isNew = !isExisting && i < totalImageCount

                if (isExisting) {
                  return (
                    <div key={`existing-${i}`} className="relative aspect-square rounded-lg overflow-hidden border bg-muted group">
                      <img src={existingUrls[i]} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setUrlsToRemove([...urlsToRemove, existingUrls[i]])}
                        className="absolute top-1 right-1 w-5 h-5 bg-destructive text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/80"
                        title="Remove image"
                      >
                        &times;
                      </button>
                      <span className="absolute bottom-1 left-1 bg-black/60 text-[9px] text-white px-1.5 py-0.5 rounded">Existing</span>
                    </div>
                  )
                }

                if (isNew) {
                  const fileIdx = i - existingCount
                  const file = images[fileIdx]
                  return (
                    <div key={`new-${i}`} className="relative aspect-square rounded-lg overflow-hidden border bg-muted group">
                      <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages(images.filter((_, fi) => fi !== fileIdx))}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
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
                    className="aspect-square rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 hover:border-primary/50 hover:bg-muted/30 transition-colors"
                  >
                    <Upload className="h-4 w-4 text-muted-foreground/40" />
                    <span className="text-[9px] text-muted-foreground/40">Slot {i + 1}</span>
                  </button>
                )
              })}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </section>

          {/* Specifications */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Specifications</span>
              <span className="text-xs text-muted-foreground/70">(optional key-value pairs)</span>
            </div>

            <div className="space-y-2">
              {specifications.map((spec, index) => (
                <div key={index} className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground/30 shrink-0" />
                  <Input
                    value={spec.key}
                    onChange={(e) => {
                      const updated = [...specifications]
                      updated[index] = { ...updated[index], key: e.target.value }
                      setSpecifications(updated)
                    }}
                    placeholder="Key"
                    className="h-8 text-sm flex-1"
                  />
                  <Input
                    value={spec.value}
                    onChange={(e) => {
                      const updated = [...specifications]
                      updated[index] = { ...updated[index], value: e.target.value }
                      setSpecifications(updated)
                    }}
                    placeholder="Value"
                    className="h-8 text-sm flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 text-destructive hover:text-destructive"
                    onClick={() => setSpecifications(specifications.filter((_, i) => i !== index))}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 gap-1"
              onClick={() => setSpecifications([...specifications, { key: '', value: '', sortOrder: specifications.length }])}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Specification
            </Button>
          </section>
        </form>
      </div>

      {/* Fixed footer */}
      <div className="flex items-center justify-end gap-3 pt-3 pb-2 border-t border-border mt-4 shrink-0">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} form="product-form" data-testid="product-submit">
          {submitting ? 'Saving...' : isEdit ? 'Update Product' : 'Create Product'}
        </Button>
      </div>
    </div>
  )
}
