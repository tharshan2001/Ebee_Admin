import { useState, useEffect, useRef } from 'react'
import { pricingService, type Unit } from '@/services/pricingService'
import { variationService, type VariationTemplate } from '@/services/variationService'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { productService, type ProductResponse, type UpdateProductRequest, type ProductSpecification } from '../services/productService'
import { categoryService, type Category } from '../services/categoryService'
import { taxService, type TaxRate } from '../services/taxService'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { Package, FileText, Image, ArrowLeft, GripVertical } from 'lucide-react'
import { UploadIcon, PlusIcon, XIcon } from '@animateicons/react/lucide'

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
    brand: '',
    price: '',
    description: '',
    tags: '',
    discountType: '',
    discountValue: '',
    maxDiscountType: '',
    maxDiscountValue: '',
  })
  // VAT rate on sales ('' = no VAT) and whether batches carry an expiry date.
  const [taxRateId, setTaxRateId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [units, setUnits] = useState<Unit[]>([])
  const [tracksExpiry, setTracksExpiry] = useState(false)
  const [subCategory, setSubCategory] = useState('')
  const [alertQuantity, setAlertQuantity] = useState('')
  const [shelfLifeDays, setShelfLifeDays] = useState('')
  const [weight, setWeight] = useState('')
  const [notForSelling, setNotForSelling] = useState(false)
  // Variable products: a header plus variations, each variation its own product with its own stock.
  type VariationRow = { name: string; price: string; cost: string; code: string }
  const [productType, setProductType] = useState<'SINGLE' | 'VARIABLE'>('SINGLE')
  const [variationRows, setVariationRows] = useState<VariationRow[]>([])
  const [existingVariations, setExistingVariations] = useState<ProductResponse[]>([])
  const [templates, setTemplates] = useState<VariationTemplate[]>([])
  const [templateId, setTemplateId] = useState('')
  const isVariable = productType === 'VARIABLE'
  const addTemplateRows = () => {
    const t = templates.find(x => x.id === templateId)
    if (!t) return
    const have = new Set([...variationRows.map(r => r.name.trim().toLowerCase()), ...existingVariations.map(v => (v.variationName || '').toLowerCase())])
    setVariationRows(rows => [...rows, ...t.values.filter(v => !have.has(v.toLowerCase())).map(v => ({ name: v, price: '', cost: '', code: '' }))])
  }
  const [taxRates, setTaxRates] = useState<TaxRate[]>([])
  const [images, setImages] = useState<File[]>([])
  const [urlsToRemove, setUrlsToRemove] = useState<string[]>([])
  const [specifications, setSpecifications] = useState<ProductSpecification[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    variationService.templates().then(setTemplates).catch(() => {})
  }, [])

  useEffect(() => {
    pricingService.listUnits().then(list => {
      setUnits(list)
      if (!isEdit) setUnitId(cur => cur || list.find(u => u.name === 'Piece')?.id || '')
    }).catch(() => {})
  }, [isEdit])

  useEffect(() => {
    categoryService.getAll().then(setActiveCategories).catch(() => {})
    taxService.listRates().then(rates => setTaxRates(rates.filter(r => r.active))).catch(() => {})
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
        brand: prod.brand || '',
        price: prod.price > 0 ? prod.price.toString() : '',
        description: prod.description || '',
        tags: prod.tags || '',
        discountType: prod.discountType || '',
        discountValue: prod.discountValue != null ? prod.discountValue.toString() : '',
        maxDiscountType: prod.maxDiscountType || '',
        maxDiscountValue: prod.maxDiscountValue != null ? prod.maxDiscountValue.toString() : '',
      })
      setSpecifications(prod.specifications || [])
      setTaxRateId(prod.taxRateId || '')
      setUnitId(prod.unitId || '')
      setProductType(prod.productType === 'VARIABLE' ? 'VARIABLE' : 'SINGLE')
      if (prod.productType === 'VARIABLE') variationService.list(prod.id).then(v => { if (!cancelled) setExistingVariations(v) }).catch(() => {})
      setTracksExpiry(!!prod.tracksExpiry)
      setSubCategory(prod.subCategory || '')
      setAlertQuantity(prod.alertQuantity != null ? String(prod.alertQuantity) : '')
      setShelfLifeDays(prod.shelfLifeDays != null ? String(prod.shelfLifeDays) : '')
      setWeight(prod.weight != null ? String(prod.weight) : '')
      setNotForSelling(!!prod.notForSelling)
    }).catch(() => {
      if (!cancelled) toast.error("Couldn't find product")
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
      const name = formData.name.trim()
      const itemCode = formData.itemCode.trim()
      const category = formData.category.trim()
      const brand = formData.brand.trim() || null
      const description = formData.description.trim()
      const tags = formData.tags.trim() || null
      const price = formData.price ? parseFloat(formData.price) : undefined
      const discountType = formData.discountType || null
      const discountValue = formData.discountValue ? parseFloat(formData.discountValue) : null
      const maxDiscountType = formData.maxDiscountType || null
      const maxDiscountValue = formData.maxDiscountValue ? parseFloat(formData.maxDiscountValue) : null

      const newRows = variationRows.filter(r => r.name.trim())
      if (isVariable && !isEdit && newRows.length === 0) {
        toast.error('Add at least one variation')
        setSubmitting(false)
        return
      }
      const toVariationInputs = () => newRows.map(r => ({
        variationName: r.name.trim(),
        price: r.price ? parseFloat(r.price) : null,
        costPrice: r.cost ? parseFloat(r.cost) : null,
        itemCode: r.code.trim() || undefined,
      }))

      if (isEdit && productId) {
        const updateData: UpdateProductRequest = {
          name, itemCode, category, brand, description, price, tags,
          discountType: discountType || null,
          discountValue: discountValue,
          maxDiscountType: maxDiscountType || null,
          maxDiscountValue: maxDiscountValue,
          taxRateId: taxRateId || null,
          tracksExpiry,
          subCategory: subCategory || null,
          alertQuantity: alertQuantity ? parseFloat(alertQuantity) : null,
          shelfLifeDays: shelfLifeDays ? parseInt(shelfLifeDays, 10) : null,
          weight: weight ? parseFloat(weight) : null,
          notForSelling,
        }
        if (images.length > 0) updateData.images = images
        if (urlsToRemove.length > 0) updateData.removeImageUrls = urlsToRemove
        if (specifications.length > 0) updateData.specifications = specifications
        await productService.updateProduct(productId, updateData)
        if (isVariable && newRows.length > 0) await variationService.add(productId, toVariationInputs())
        if (unitId !== (selectedProduct?.unitId || '')) await pricingService.setBaseUnit(productId, unitId || null)
        toast.success('Product updated')
      } else {
        const created = await productService.createProduct({
          name, itemCode, category, brand, description, price, tags,
          discountType: discountType || null,
          discountValue: discountValue,
          maxDiscountType: maxDiscountType || null,
          maxDiscountValue: maxDiscountValue,
          specifications,
          taxRateId: taxRateId || null,
          tracksExpiry,
          subCategory: subCategory || null,
          alertQuantity: alertQuantity ? parseFloat(alertQuantity) : null,
          shelfLifeDays: shelfLifeDays ? parseInt(shelfLifeDays, 10) : null,
          weight: weight ? parseFloat(weight) : null,
          notForSelling,
          productType,
          // Images picked while creating used to be dropped; send them with the product.
          images: images.length > 0 ? images : undefined,
        })
        if (unitId) await pricingService.setBaseUnit(created.id, unitId)
        if (isVariable) await variationService.add(created.id, toVariationInputs())
        toast.success('Product created')
      }

      if (isEdit && productId) {
        navigate(`/products/${productId}`, { replace: true })
      } else {
        navigate(`/products?${searchParams.toString()}`, { replace: true })
      }
    } catch (error) {
      console.error('[ProductForm] Failed to save product:', error)
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Couldn't save product")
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
                <Label htmlFor="productType" className="text-sm text-foreground mb-1.5 block">Product type</Label>
                <select id="productType" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm disabled:opacity-70"
                  value={productType} disabled={isEdit} onChange={(e) => {
                    // A combo is built from other products, so it has its own editor.
                    if (e.target.value === 'COMBO') { navigate('/combos?new=1'); return }
                    setProductType(e.target.value === 'VARIABLE' ? 'VARIABLE' : 'SINGLE')
                  }} data-testid="product-type">
                  <option value="SINGLE">Single product</option>
                  <option value="VARIABLE">Variable (has variations such as size or colour)</option>
                  {!isEdit && <option value="COMBO">Combo (a bundle of other products)</option>}
                </select>
                {isEdit && selectedProduct?.parentProductId && (
                  <p className="text-xs text-muted-foreground mt-1">This is a variation ({selectedProduct.variationName}). Its name is the header's name plus the variation.</p>
                )}
              </div>
              <div>
                <Label htmlFor="name" className="text-sm text-foreground mb-1.5 block">Name *</Label>
                <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required placeholder="Product name" className="h-9 text-sm" data-testid="product-name" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="itemCode" className="text-sm text-foreground mb-1.5 block">Item Code{isEdit ? ' *' : ''}</Label>
                  <Input id="itemCode" value={formData.itemCode} onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })} required={isEdit} placeholder={isEdit ? 'e.g., ITEM-001' : 'Leave blank to generate'} className="h-9 text-sm" data-testid="product-item-code" />
                </div>
                <div>
                  <Label htmlFor="category" className="text-sm text-foreground mb-1.5 block">Category *</Label>
                  <Select value={formData.category} onValueChange={(v) => { setFormData({ ...formData, category: v ?? '' }); setSubCategory('') }}>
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
                <div>
                  <Label htmlFor="subCategory" className="text-sm text-foreground mb-1.5 block">Sub-category</Label>
                  <select id="subCategory" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
                    value={subCategory} onChange={(e) => setSubCategory(e.target.value)} data-testid="product-sub-category">
                    <option value="">None</option>
                    {(activeCategories.find(c => c.name === formData.category)?.subCategories ?? []).map(sc => <option key={sc} value={sc}>{sc}</option>)}
                  </select>
                </div>
                <div>
                  <Label htmlFor="brand" className="text-sm text-foreground mb-1.5 block">Brand</Label>
                  <Input id="brand" value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} placeholder="e.g., Samsung, Apple" className="h-9 text-sm" />
                </div>
              </div>
              <div>
                <Label htmlFor="price" className="text-sm text-foreground mb-1.5 block">Selling Price (LKR)</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="Set selling price"
                  className="h-9 text-sm max-w-[200px]"
                />
                {isEdit && selectedProduct?.inventory?.averageCost != null && selectedProduct.inventory.averageCost > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Avg cost (WAC): LKR {selectedProduct.inventory.averageCost.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="taxRate" className="text-sm text-foreground mb-1.5 block">VAT rate</Label>
                  <Select value={taxRateId || 'none'} onValueChange={(v) => setTaxRateId(!v || v === 'none' ? '' : v)}>
                    <SelectTrigger id="taxRate" className="h-9 text-sm" data-testid="tax-rate-select">
                      {taxRateId
                        ? (() => { const r = taxRates.find(t => t.id === taxRateId); return r ? `${r.name} (${r.rate}%)` : 'VAT rate' })()
                        : <span>No VAT</span>}
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" disabled={isEdit && !!selectedProduct?.taxRateId}>No VAT</SelectItem>
                      {taxRates.map(r => (
                        <SelectItem key={r.id} value={r.id}>{r.name} ({r.rate}%)</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">
                    {isEdit && selectedProduct?.taxRateId
                      ? 'Can be changed to another rate, not removed.'
                      : 'Charged only when the business is VAT registered.'}
                  </p>
                </div>
                <div>
                  <Label htmlFor="unitId" className="text-sm text-foreground mb-1.5 block">Unit</Label>
                  <select id="unitId" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
                    value={unitId} onChange={(e) => setUnitId(e.target.value)} data-testid="product-unit">
                    <option value="">Piece</option>
                    {units.filter(u => !u.pack || u.id === unitId).map(u => <option key={u.id} value={u.id}>{u.name} ({u.shortName})</option>)}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1">Stock is counted in this unit. Packs such as Box of 12 are set under Pricing.</p>
                </div>
                <div>
                  <Label htmlFor="alertQuantity" className="text-sm text-foreground mb-1.5 block">Alert quantity</Label>
                  <Input id="alertQuantity" type="number" min="0" step="any" className="h-9 text-sm" placeholder="e.g. 10"
                    value={alertQuantity} onChange={(e) => setAlertQuantity(e.target.value)} />
                  <p className="text-xs text-muted-foreground mt-1">Low-stock warning when available stock falls to this.</p>
                </div>
                <div>
                  <Label htmlFor="weight" className="text-sm text-foreground mb-1.5 block">Weight per unit (kg)</Label>
                  <Input id="weight" type="number" min="0" step="any" className="h-9 text-sm" placeholder="e.g. 0.25"
                    value={weight} onChange={(e) => setWeight(e.target.value)} />
                </div>
                <div>
                  <Label className="text-sm text-foreground mb-1.5 block">Selling</Label>
                  <label className="flex items-start gap-2 text-sm cursor-pointer">
                    <input type="checkbox" className="mt-0.5" checked={notForSelling}
                      onChange={(e) => setNotForSelling(e.target.checked)} data-testid="not-for-selling" />
                    <span>
                      Not for selling
                      <span className="block text-xs text-muted-foreground">Raw materials and ingredients. Hidden from order pickers; can still be bought and counted.</span>
                    </span>
                  </label>
                </div>
                <div>
                  <Label className="text-sm text-foreground mb-1.5 block">Expiry dates</Label>
                  <label className="flex items-start gap-2 text-sm cursor-pointer">
                    <input type="checkbox" className="mt-0.5" checked={tracksExpiry}
                      onChange={(e) => setTracksExpiry(e.target.checked)} data-testid="tracks-expiry" />
                    <span>
                      Track expiry dates
                      <span className="block text-xs text-muted-foreground">Every batch needs an expiry date when received; sold earliest-expiry first, expired stock never sold.</span>
                    </span>
                  </label>
                  {tracksExpiry && (
                    <div className="mt-2">
                      <Label htmlFor="shelfLifeDays" className="text-xs text-muted-foreground mb-1 block">Shelf life (days)</Label>
                      <Input id="shelfLifeDays" type="number" min="1" step="1" className="h-8 w-32 text-sm" placeholder="e.g. 180"
                        value={shelfLifeDays} onChange={(e) => setShelfLifeDays(e.target.value)} />
                      <p className="text-xs text-muted-foreground mt-1">Suggests the expiry date when stock arrives without one.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Variations */}
          {isVariable && (
            <section className="bg-card border border-border rounded-lg p-5" data-testid="variations-section">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Variations</span>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Each variation is its own product with its own stock, named like "{formData.name || 'Product'} - Large". Price and cost left empty copy the product's.
              </p>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <select aria-label="Fill from template" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  <option value="">Fill from template…</option>
                  {templates.map(t => <option key={t.id} value={t.id}>{t.name}: {t.values.join(', ')}</option>)}
                </select>
                <Button type="button" size="sm" variant="outline" className="h-8" disabled={!templateId} onClick={addTemplateRows}>Add rows</Button>
                <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setVariationRows(r => [...r, { name: '', price: '', cost: '', code: '' }])}>Add blank row</Button>
              </div>
              {(existingVariations.length > 0 || variationRows.length > 0) && (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="py-1.5 font-normal">Variation</th><th className="py-1.5 font-normal">Item code</th>
                      <th className="py-1.5 font-normal">Price (LKR)</th><th className="py-1.5 font-normal">Cost (LKR)</th><th className="w-16" />
                    </tr>
                  </thead>
                  <tbody>
                    {existingVariations.map(v => (
                      <tr key={v.id} className="border-t border-border">
                        <td className="py-2">{v.variationName}</td>
                        <td className="py-2 text-muted-foreground">{v.itemCode}</td>
                        <td className="py-2 tabular-nums">{v.price.toLocaleString('en-LK', { minimumFractionDigits: 2 })}</td>
                        <td className="py-2 tabular-nums">{(v.costPrice ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}</td>
                        <td className="py-2 text-right"><a className="text-xs text-primary hover:underline" href={`/products/${v.id}`}>Open</a></td>
                      </tr>
                    ))}
                    {variationRows.map((r, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="py-1.5 pr-2"><Input aria-label="Variation name" className="h-8" value={r.name} maxLength={100} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /></td>
                        <td className="py-1.5 pr-2"><Input aria-label="Item code" className="h-8" placeholder="auto" value={r.code} maxLength={50} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, code: e.target.value } : x))} /></td>
                        <td className="py-1.5 pr-2"><Input aria-label="Price" type="number" min="0" step="any" className="h-8" placeholder={formData.price || 'same'} value={r.price} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} /></td>
                        <td className="py-1.5 pr-2"><Input aria-label="Cost" type="number" min="0" step="any" className="h-8" placeholder="same" value={r.cost} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, cost: e.target.value } : x))} /></td>
                        <td className="py-1.5 text-right"><Button type="button" size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setVariationRows(rows => rows.filter((_, j) => j !== i))}>Remove</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {/* Discount */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Catalog Discount</span>
              <span className="text-xs text-muted-foreground/70">(optional)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="discountType" className="text-sm text-foreground mb-1.5 block">Type</Label>
                <Select
                  value={formData.discountType || '_none'}
                  onValueChange={(v) => setFormData({ ...formData, discountType: v === '_none' ? '' : (v ?? ''), discountValue: v === '_none' ? '' : formData.discountValue })}
                >
                  <SelectTrigger className="h-9 text-sm" data-testid="product-discount-type">
                    <SelectValue placeholder="No discount" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">No discount</SelectItem>
                    <SelectItem value="PERCENTAGE">PERCENTAGE</SelectItem>
                    <SelectItem value="FIXED">FIXED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="discountValue" className="text-sm text-foreground mb-1.5 block">
                  Discount Value {formData.discountType === 'PERCENTAGE' ? '(%)' : formData.discountType === 'FIXED' ? '(LKR)' : ''}
                </Label>
                <Input
                  id="discountValue"
                  type="number"
                  step={formData.discountType === 'PERCENTAGE' ? '1' : '0.01'}
                  min="0"
                  max={formData.discountType === 'PERCENTAGE' ? '100' : undefined}
                  value={formData.discountValue}
                  onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                  disabled={!formData.discountType}
                  placeholder={formData.discountType ? 'e.g. 20' : 'select type first'}
                  className="h-9 text-sm"
                  data-testid="product-discount-value"
                />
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
                  onValueChange={(v) => setFormData({ ...formData, maxDiscountType: v === '_none' ? '' : (v ?? ''), maxDiscountValue: v === '_none' ? '' : formData.maxDiscountValue })}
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

          {/* Tags */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tags</span>
            </div>
            <Input value={formData.tags} onChange={(e) => setFormData({ ...formData, tags: e.target.value })} placeholder="e.g. electronics, sale, new arrival (comma separated)" className="text-sm" />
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
                      <ImageWithFallback src={existingUrls[i]} className="w-full h-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground/40" />
                      <button
                        type="button"
                        onClick={() => setUrlsToRemove([...urlsToRemove, existingUrls[i]])}
                        className="absolute top-1 right-1 w-5 h-5 bg-destructive text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/80"
                        title="Remove image"
                      >
                        &times;
                      </button>
                      <span className="absolute bottom-1 left-1 bg-black/60 text-xs text-white px-1.5 py-0.5 rounded">Existing</span>
                    </div>
                  )
                }

                if (isNew) {
                  const fileIdx = i - existingCount
                  const file = images[fileIdx]
                  return (
                    <div key={`new-${i}`} className="relative aspect-square rounded-lg overflow-hidden border bg-muted group">
                      <ImageWithFallback src={URL.createObjectURL(file)} className="w-full h-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground/40" />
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
                    <UploadIcon className="h-4 w-4 text-muted-foreground/40" />
                    <span className="text-xs text-muted-foreground/40">Slot {i + 1}</span>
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
                    <XIcon className="h-3.5 w-3.5" />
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
              <PlusIcon className="h-3.5 w-3.5" />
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
