import { isServerFailure } from '@/lib/pageLoad'
import { useState, useEffect, useRef, type ChangeEvent, type FormEvent } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { pricingService, type Unit } from '@/services/pricingService'
import { variationService, type VariationTemplate } from '@/services/variationService'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { productService, type ProductResponse, type UpdateProductRequest, type ProductSpecification } from '../services/productService'
import { categoryService, type Category } from '../services/categoryService'
import { brandService, type Brand } from '../services/brandService'
import { taxService, type TaxRate } from '../services/taxService'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { TaskProgress, type TaskItem } from '@/components/ui/task-progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { cn } from '@/lib/utils'
import { marginPercent } from '@/lib/costChange'
import { Package, Image, ArrowLeft, Layers, Banknote, Warehouse, Percent, ListChecks, ChevronDown, ChevronUp, Tag, X, Plus, Star, Replace, Trash2, Loader2 } from 'lucide-react'
import { UploadIcon, PlusIcon, XIcon } from '@animateicons/react/lucide'

type PendingImage = { file: File; url: string }
type VariationRow = { name: string; price: string; cost: string; code: string }

const MAX_IMAGES = 10
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

const sectionClass = 'bg-card border border-border rounded-lg'
const sectionHeader = 'flex items-center justify-between gap-3 px-4 py-3 border-b border-border'
const sectionTitle = 'type-card-title flex items-center gap-2 text-foreground'

/** Error text for a discount type + value pair, or '' when it is fine (or not set). */
function discountProblem(type: string, value: string, price: number): string {
  if (!type) return ''
  const n = parseFloat(value)
  if (value === '' || !Number.isFinite(n) || n <= 0) return 'Enter a value above zero.'
  if (type === 'PERCENTAGE' && n > 100) return "A percentage can't exceed 100%."
  if (type === 'FIXED' && price > 0 && n > price) return "A fixed amount can't exceed the selling price."
  return ''
}

export default function ProductForm() {
  const navigate = useNavigate()
  const { productId } = useParams()
  const isEdit = !!productId
  const backPath = isEdit ? `/products/${productId}` : '/products'

  const [selectedProduct, setSelectedProduct] = useState<ProductResponse | null>(null)
  const [activeCategories, setActiveCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [quickKind, setQuickKind] = useState<'category' | 'brand'>('category')
  const [quickOpen, setQuickOpen] = useState(false)
  const [quickSubs, setQuickSubs] = useState('')
  const [quickName, setQuickName] = useState('')
  const [quickError, setQuickError] = useState('')
  const [quickSaving, setQuickSaving] = useState(false)
  const [loadingProduct, setLoadingProduct] = useState(isEdit)
  const [loadFailed, setLoadFailed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [saveTasks, setSaveTasks] = useState<TaskItem[] | null>(null)
  const submitIntentRef = useRef<'save' | 'save-and-stock'>('save')
  const [savingIntent, setSavingIntent] = useState<'save' | 'save-and-stock'>('save')
  const [showErrors, setShowErrors] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [leaveTo, setLeaveTo] = useState<string | null>(null)
  const touch = () => setDirty(true)

  const [formData, setFormData] = useState({
    name: '',
    itemCode: '',
    category: '',
    brand: '',
    price: '',
    costPrice: '',
    description: '',
    tags: '',
    discountType: '',
    discountValue: '',
    discountStartsAt: '',
    discountEndsAt: '',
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
  const [productType, setProductType] = useState<'SINGLE' | 'VARIABLE'>('SINGLE')
  const [variationRows, setVariationRows] = useState<VariationRow[]>([])
  const [existingVariations, setExistingVariations] = useState<ProductResponse[]>([])
  const [templates, setTemplates] = useState<VariationTemplate[]>([])
  const [templateId, setTemplateId] = useState('')
  const [showDiscounts, setShowDiscounts] = useState(false)
  const [showSpecs, setShowSpecs] = useState(false)
  const isVariable = productType === 'VARIABLE'
  const addTemplateRows = () => {
    const t = templates.find(x => x.id === templateId)
    if (!t) return
    const have = new Set([...variationRows.map(r => r.name.trim().toLowerCase()), ...existingVariations.map(v => (v.variationName || '').toLowerCase())])
    setVariationRows(rows => [...rows, ...t.values.filter(v => !have.has(v.toLowerCase())).map(v => ({ name: v, price: '', cost: '', code: '' }))])
    touch()
  }
  const [taxRates, setTaxRates] = useState<TaxRate[]>([])
  // Previews are created once per picked file (not on every render) and revoked when dropped.
  const [images, setImages] = useState<PendingImage[]>([])
  const imagesRef = useRef<PendingImage[]>([])
  // Editing: photos are saved as they are changed, so these only track what is in flight.
  const [busyImage, setBusyImage] = useState<string | null>(null)
  const [deleteImageId, setDeleteImageId] = useState<string | null>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const replaceTargetRef = useRef<string | null>(null)
  const [specifications, setSpecifications] = useState<ProductSpecification[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    imagesRef.current = images
  }, [images])

  useEffect(() => () => {
    imagesRef.current.forEach(img => URL.revokeObjectURL(img.url))
  }, [])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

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
    brandService.getAll().then(setBrands).catch(() => {})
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
        costPrice: prod.costPrice > 0 ? prod.costPrice.toString() : '',
        description: prod.description || '',
        tags: prod.tags || '',
        discountType: prod.discountType || '',
        discountValue: prod.discountValue != null ? prod.discountValue.toString() : '',
        discountStartsAt: prod.discountStartsAt?.slice(0, 16) ?? '',
        discountEndsAt: prod.discountEndsAt?.slice(0, 16) ?? '',
        maxDiscountType: prod.maxDiscountType || '',
        maxDiscountValue: prod.maxDiscountValue != null ? prod.maxDiscountValue.toString() : '',
      })
      setSpecifications(prod.specifications || [])
      if ((prod.specifications || []).length > 0) setShowSpecs(true)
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
      if (prod.discountType || prod.maxDiscountType) setShowDiscounts(true)
    }).catch((err: unknown) => {
      if (cancelled) return
      if (isServerFailure(err)) { setLoadFailed(true); return }
      toast.error("Couldn't find product")
      navigate('/products', { replace: true })
    }).finally(() => {
      if (!cancelled) setLoadingProduct(false)
    })
    return () => { cancelled = true }
  }, [productId, navigate])

  const numericPrice = parseFloat(formData.price) || 0
  const numericCost = parseFloat(formData.costPrice) || 0
  const nameError = !formData.name.trim() ? 'Add a product name.' : ''
  const categoryError = !formData.category.trim() ? 'Choose a category.' : ''
  const itemCodeError = isEdit && !formData.itemCode.trim() ? 'Item code is required.' : ''
  const variationsError = isVariable && !isEdit && variationRows.filter(r => r.name.trim()).length === 0 ? 'Add at least one variation.' : ''
  const discountError = discountProblem(formData.discountType, formData.discountValue, numericPrice)
  const capError = discountProblem(formData.maxDiscountType, formData.maxDiscountValue, numericPrice)
  const formBlockers = [
    nameError,
    categoryError,
    itemCodeError,
    variationsError,
    discountError && `Default discount: ${discountError}`,
    capError && `Discount cap: ${capError}`,
  ].filter(Boolean)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const intent = submitIntentRef.current
    submitIntentRef.current = 'save'

    if (formBlockers.length > 0) {
      setShowErrors(true)
      if (discountError || capError) setShowDiscounts(true)
      const target = nameError
        ? '#name'
        : categoryError
        ? '#category'
        : itemCodeError
        ? '#itemCode'
        : variationsError
        ? '#add-variation-row'
        : ''
      if (target) document.querySelector<HTMLElement>(target)?.focus()
      return
    }

    setSavingIntent(intent)
    setSubmitting(true)
    setFormError(null)
    let activeTask = 'save'
    const setTask = (id: string, patch: Partial<TaskItem>) =>
      setSaveTasks(list => list && list.map(t => (t.id === id ? { ...t, ...patch } : t)))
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
      const imageFiles = images.map(img => img.file)
      const hasImages = imageFiles.length > 0
      const hasSetup = isEdit
        ? (isVariable && variationRows.some(r => r.name.trim())) || unitId !== (selectedProduct?.unitId || '')
        : Boolean(unitId) || isVariable
      activeTask = hasImages ? 'images' : 'save'
      setSaveTasks([
        { id: 'details', label: 'Check product details', status: 'done' },
        ...(hasImages ? [{ id: 'images', label: 'Upload images', status: 'active' as const, progress: 0 }] : []),
        { id: 'save', label: isEdit ? 'Save changes' : 'Save the product', status: hasImages ? 'pending' as const : 'active' as const },
        ...(hasSetup ? [{ id: 'setup', label: 'Set up units and variations', status: 'pending' as const }] : []),
      ])
      const onUploadProgress = hasImages
        ? (percent: number) => {
            setTask('images', { progress: percent })
            if (percent >= 100) {
              setTask('images', { status: 'done' })
              setTask('save', { status: 'active' })
              activeTask = 'save'
            }
          }
        : undefined
      const startSetup = () => { activeTask = 'setup'; setTask('save', { status: 'done' }); setTask('setup', { status: 'active' }) }
      const finish = async () => {
        setTask(activeTask, { status: 'done' })
        if (hasImages) setTask('images', { status: 'done' })
        await new Promise(resolve => setTimeout(resolve, 700))
      }

      const newRows = variationRows.filter(r => r.name.trim())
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
          discountStartsAt: discountType ? formData.discountStartsAt : '',
          discountEndsAt: discountType ? formData.discountEndsAt : '',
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
        // Only when it was changed here, so a purchase received meanwhile keeps its cost.
        if (numericCost !== (selectedProduct?.costPrice ?? 0)) updateData.costPrice = numericCost
        if (specifications.length > 0) updateData.specifications = specifications
        await productService.updateProduct(productId, updateData, onUploadProgress)
        if (hasSetup) startSetup()
        if (isVariable && newRows.length > 0) await variationService.add(productId, toVariationInputs())
        if (unitId !== (selectedProduct?.unitId || '')) await pricingService.setBaseUnit(productId, unitId || null)
        await finish()
        toast.success('Product updated')
        navigate(`/products/${productId}`, { replace: true })
      } else {
        const created = await productService.createProduct({
          costPrice: numericCost,
          name, itemCode, category, brand, description, price, tags,
          discountType: discountType || null,
          discountValue: discountValue,
          discountStartsAt: discountType ? formData.discountStartsAt : '',
          discountEndsAt: discountType ? formData.discountEndsAt : '',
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
          images: imageFiles.length > 0 ? imageFiles : undefined,
        }, onUploadProgress)
        try {
          if (hasSetup) startSetup()
          if (unitId) await pricingService.setBaseUnit(created.id, unitId)
          if (isVariable) await variationService.add(created.id, toVariationInputs())
        } catch (setupError) {
          // The product exists now. Pressing Save again here would create a second one, so carry on in its edit page.
          const why = (setupError as { response?: { data?: { message?: string } } }).response?.data?.message
          toast.error(`Product created, but its units or variations were not saved${why ? `: ${why}` : ''}. Finish them here.`)
          navigate(`/products/${created.id}/edit`, { replace: true })
          return
        }
        await finish()
        toast.success('Product created')
        if (intent === 'save-and-stock' && !isVariable) {
          navigate(`/products/${created.id}?openStock=1`, { replace: true })
        } else {
          navigate(`/products/${created.id}`, { replace: true })
        }
      }
    } catch (error) {
      console.error('[ProductForm] Failed to save product:', error)
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message || "Couldn't save product"
      setFormError(message)
      setTask(activeTask, { status: 'error', error: message })
    } finally {
      setSubmitting(false)
    }
  }

  // Editing shows the stored photos (saved as they are changed); creating shows the ones picked so far.
  const savedImages = isEdit && selectedProduct
    ? (selectedProduct.images ?? selectedProduct.imageUrls.map((imageUrl, i) => ({ id: imageUrl, imageUrl, sortOrder: i })))
    : []
  const totalImageCount = savedImages.length + images.length

  const imageProblem = (file: File) => {
    if (!file.type.startsWith('image/')) return `${file.name} is not an image`
    if (file.size > MAX_IMAGE_BYTES) return `${file.name} is larger than 10 MB`
    return null
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    const valid = picked.filter(file => {
      const problem = imageProblem(file)
      if (problem) toast.error(problem)
      return !problem
    })
    const remaining = Math.max(MAX_IMAGES - totalImageCount, 0)
    if (valid.length > remaining) {
      toast.error(`A product can have ${MAX_IMAGES} images. Added the first ${remaining}.`)
    }
    const accepted = valid.slice(0, remaining)
    if (accepted.length === 0) return
    if (isEdit && productId) {
      setBusyImage('add')
      try {
        setSelectedProduct(await productService.uploadImages(productId, accepted))
        toast.success(accepted.length === 1 ? 'Photo added' : `${accepted.length} photos added`)
      } catch (error) {
        toast.error(reasonOf(error) ?? "Couldn't add the photos")
      } finally {
        setBusyImage(null)
      }
      return
    }
    setImages(prev => [...prev, ...accepted.map(file => ({ file, url: URL.createObjectURL(file) }))])
  }

  const reasonOf = (error: unknown) => (error as { response?: { data?: { message?: string } } })?.response?.data?.message

  const handleReplaceChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const imageId = replaceTargetRef.current
    e.target.value = ''
    if (!file || !imageId || !productId) return
    const problem = imageProblem(file)
    if (problem) { toast.error(problem); return }
    setBusyImage(imageId)
    try {
      setSelectedProduct(await productService.replaceImage(productId, imageId, file))
      toast.success('Photo replaced')
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't replace the photo")
    } finally {
      setBusyImage(null)
    }
  }

  const makeMainImage = async (imageId: string) => {
    if (!productId) return
    setBusyImage(imageId)
    try {
      setSelectedProduct(await productService.setMainImage(productId, imageId))
      toast.success('Main photo changed')
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't change the main photo")
    } finally {
      setBusyImage(null)
    }
  }

  const deleteSavedImage = async () => {
    const imageId = deleteImageId
    setDeleteImageId(null)
    if (!imageId || !productId) return
    setBusyImage(imageId)
    try {
      await productService.deleteImage(productId, imageId)
      setSelectedProduct(prev => {
        if (!prev) return prev
        const gone = prev.images?.find(img => img.id === imageId)
        return {
          ...prev,
          images: prev.images?.filter(img => img.id !== imageId).map((img, i) => ({ ...img, sortOrder: i })),
          imageUrls: gone ? prev.imageUrls.filter(url => url !== gone.imageUrl) : prev.imageUrls,
        }
      })
      toast.success('Photo deleted')
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't delete the photo")
    } finally {
      setBusyImage(null)
    }
  }

  const removePendingImage = (index: number) => {
    const target = images[index]
    if (target) URL.revokeObjectURL(target.url)
    setImages(prev => prev.filter((_, i) => i !== index))
    touch()
  }

  const requestLeave = (path: string) => {
    if (dirty) setLeaveTo(path)
    else navigate(path)
  }

  // An empty form here could be saved over the real product.
  if (loadFailed) return null

  if (loadingProduct) {
    return (
      <div className="flex h-full flex-col">
        <div className="mb-4 flex shrink-0 items-center gap-3">
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="h-4 w-56" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-4">
          <div className="space-y-4">
            <Skeleton className="h-72 w-full rounded-lg" />
            <Skeleton className="h-52 w-full rounded-lg" />
            <Skeleton className="h-44 w-full rounded-lg" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-56 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        </div>
      </div>
    )
  }

  const numericDiscount = parseFloat(formData.discountValue) || 0
  const rawDiscountAmount = formData.discountType === 'PERCENTAGE'
    ? numericPrice * (Math.min(100, Math.max(0, numericDiscount)) / 100)
    : formData.discountType === 'FIXED'
      ? Math.max(0, numericDiscount)
      : 0
  const numericCap = parseFloat(formData.maxDiscountValue) || 0
  const cappedDiscountAmount = formData.maxDiscountType === 'FIXED' && numericCap > 0
    ? Math.min(rawDiscountAmount, numericCap)
    : formData.maxDiscountType === 'PERCENTAGE' && numericCap > 0
      ? Math.min(rawDiscountAmount, numericPrice * (Math.min(100, Math.max(0, numericCap)) / 100))
      : rawDiscountAmount
  const discountedPrice = Math.max(0, numericPrice - cappedDiscountAmount)
  const wac = selectedProduct?.inventory?.averageCost ?? 0
  const marginPct = numericCost > 0 ? marginPercent(discountedPrice, numericCost) : null
  const availableSubCategories = activeCategories.find(c => c.name === formData.category)?.subCategories ?? []
  const showBlockers = showErrors && formBlockers.length > 0
  const openQuickAdd = (kind: 'category' | 'brand') => { setQuickKind(kind); setQuickOpen(true) }
  const closeQuickAdd = () => { setQuickOpen(false); setQuickName(''); setQuickSubs(''); setQuickError('') }

  const submitQuickAdd = async (e: FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const name = quickName.trim()
    if (!name) { setQuickError('Enter a name.'); return }
    setQuickSaving(true)
    try {
      if (quickKind === 'category') {
        const subs = [...new Set(quickSubs.split(',').map(x => x.trim()).filter(Boolean))]
        const created = await categoryService.create(name, subs.length ? subs : undefined)
        setActiveCategories(prev => [...prev.filter(c => c.id !== created.id), created])
        setFormData(prev => ({ ...prev, category: created.name }))
        setSubCategory('')
      } else {
        const created = await brandService.create(name)
        setBrands(prev => [...prev.filter(b => b.id !== created.id), created])
        setFormData(prev => ({ ...prev, brand: created.name }))
      }
      touch()
      closeQuickAdd()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setQuickError(msg || 'Could not add it. Try again.')
    } finally {
      setQuickSaving(false)
    }
  }

  // A product's brand may predate the list or have been deleted; keep it selectable so saving doesn't drop it.
  const brandNames = brands.map(b => b.name)
  const brandValue = brandNames.find(n => n.toLowerCase() === formData.brand.trim().toLowerCase()) ?? formData.brand.trim()
  const brandOptions = brandValue && !brandNames.includes(brandValue) ? [...brandNames, brandValue] : brandNames

  const structureOptions: { value: 'SINGLE' | 'VARIABLE'; label: string; testId: string; desc: string; icon: typeof Package }[] = [
    { value: 'SINGLE', label: 'Single item', testId: 'product-type', desc: 'One SKU with one price and stock count.', icon: Package },
    { value: 'VARIABLE', label: 'Variable', testId: 'product-type-variable', desc: 'Options like size or pack, each tracked separately.', icon: Layers },
  ]

  return (
    <div className="h-full flex flex-col overflow-x-hidden">
      <div className="flex items-center gap-3 mb-4 shrink-0">
        <Button variant="ghost" size="icon" className="size-8" aria-label={isEdit ? 'Back to product' : 'Back to products'} onClick={() => requestLeave(backPath)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-sm text-muted-foreground">
            {isEdit ? `Editing ${formData.name || 'product'}${formData.itemCode ? ` · ${formData.itemCode}` : ''}` : 'Set up identity, pricing, stock rules, and media.'}
          </p>
          {notForSelling && (
            <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Not for selling
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <form id="product-form" onSubmit={handleSubmit} onChange={touch} noValidate className="min-w-0">
          <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-4">
            <div className="min-w-0 space-y-4">
              {formError && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
                  {formError}
                </div>
              )}

              <section className={sectionClass}>
                <div className={sectionHeader}>
                  <h2 className={sectionTitle}><Package className="h-3.5 w-3.5 text-muted-foreground" />Basic details</h2>
                  <span className="text-xs text-muted-foreground">* required</span>
                </div>
                <div className="space-y-4 p-4">
                  <div>
                    <Label className="text-sm text-foreground mb-2 block">Product structure</Label>
                    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Product structure">
                      {structureOptions.map(option => {
                        const Icon = option.icon
                        return (
                          <button
                            key={option.value}
                            type="button"
                            disabled={isEdit}
                            aria-pressed={productType === option.value}
                            data-testid={option.testId}
                            data-value={option.value}
                            onClick={() => { setProductType(option.value); touch() }}
                            className={cn(
                              'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
                              productType === option.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                              isEdit && productType !== option.value && 'opacity-50'
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />{option.label}
                          </button>
                        )
                      })}
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {isEdit ? "The structure can't be changed after the product is created. " : ''}
                      {structureOptions.find(o => o.value === productType)?.desc}
                      {!isEdit && (
                        <>
                          {' '}Bundling products?{' '}
                          <button type="button" className="font-medium text-primary hover:underline" onClick={() => requestLeave('/combos/new')}>Create a combo instead</button>.
                        </>
                      )}
                    </p>
                    {isEdit && selectedProduct?.parentProductId && <p className="text-xs text-muted-foreground mt-2">This is a variation ({selectedProduct.variationName}). Its name is the header's name plus the variation.</p>}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <Label htmlFor="name" className="text-sm text-foreground mb-1.5 block">Name *</Label>
                      <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Product name" className="h-9 text-sm" data-testid="product-name" aria-invalid={showErrors && !!nameError} aria-describedby={showErrors && nameError ? 'name-error' : undefined} />
                      {showErrors && nameError && <p id="name-error" className="mt-1 text-xs text-destructive" role="alert">{nameError}</p>}
                    </div>
                    <div>
                      <Label htmlFor="itemCode" className="text-sm text-foreground mb-1.5 block">Item code{isEdit ? ' *' : ''}</Label>
                      <Input id="itemCode" value={formData.itemCode} onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })} placeholder={isEdit ? 'e.g., ITEM-001' : 'Leave blank to generate'} className="h-9 text-sm" data-testid="product-item-code" aria-invalid={showErrors && !!itemCodeError} aria-describedby={showErrors && itemCodeError ? 'itemCode-error' : undefined} />
                      {showErrors && itemCodeError && <p id="itemCode-error" className="mt-1 text-xs text-destructive" role="alert">{itemCodeError}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between"><Label htmlFor="category" className="text-sm text-foreground">Category *</Label><button type="button" onClick={() => openQuickAdd('category')} aria-label="Add a new category" className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Plus className="h-3 w-3" aria-hidden="true" />New</button></div>
                      <Select value={formData.category} onValueChange={(v) => { setFormData({ ...formData, category: v ?? '' }); setSubCategory(''); touch() }}>
                        <SelectTrigger id="category" className="h-9 w-full text-sm" data-testid="product-category" aria-invalid={showErrors && !!categoryError} aria-describedby={showErrors && categoryError ? 'category-error' : undefined}><SelectValue placeholder="Select category" /></SelectTrigger>
                        <SelectContent>{activeCategories.map(cat => <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>)}</SelectContent>
                      </Select>
                      {showErrors && categoryError && <p id="category-error" className="mt-1 text-xs text-destructive" role="alert">{categoryError}</p>}
                    </div>
                    <div>
                      <Label htmlFor="subCategory" className="text-sm text-foreground mb-1.5 block">Sub-category</Label>
                      <Select value={subCategory || '_none'} onValueChange={(v) => { setSubCategory(!v || v === '_none' ? '' : v); touch() }}>
                        <SelectTrigger id="subCategory" className="h-9 w-full text-sm" data-testid="product-sub-category">{subCategory || 'None'}</SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">None</SelectItem>
                          {availableSubCategories.map(sc => <SelectItem key={sc} value={sc}>{sc}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {formData.category && availableSubCategories.length === 0 && <p className="mt-1 text-xs text-muted-foreground">This category has no sub-categories. Add them on the Categories page.</p>}
                    </div>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between"><Label htmlFor="brand" className="text-sm text-foreground">Brand</Label><button type="button" onClick={() => openQuickAdd('brand')} aria-label="Add a new brand" className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Plus className="h-3 w-3" aria-hidden="true" />New</button></div>
                      <Select value={brandValue || '_none'} onValueChange={(v) => { setFormData({ ...formData, brand: !v || v === '_none' ? '' : v }); touch() }}>
                        <SelectTrigger id="brand" className="h-9 w-full text-sm" data-testid="product-brand">{brandValue || <span className="text-muted-foreground">None</span>}</SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">None</SelectItem>
                          {brandOptions.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {brands.length === 0 && <p className="mt-1 text-xs text-muted-foreground">No brands yet. Add them under Products, Catalog, Brands.</p>}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="description" className="text-sm text-foreground mb-1.5 block">Description</Label>
                    <Textarea id="description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={3} placeholder="Product description..." className="text-sm" />
                  </div>
                </div>
              </section>

              {isVariable && (
                <section className={sectionClass} data-testid="variations-section">
                  <div className={sectionHeader}>
                    <h2 className={sectionTitle}><Layers className="h-3.5 w-3.5 text-muted-foreground" />Variations</h2>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-muted-foreground mb-4">Each variation is its own product with its own stock, named like "{formData.name || 'Product'} - Large". Leave price/cost blank to inherit.</p>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <Select value={templateId || '_none'} onValueChange={(v) => setTemplateId(!v || v === '_none' ? '' : v)}>
                        <SelectTrigger aria-label="Fill from template" className="h-8 w-64 text-sm">
                          {templateId ? (() => { const t = templates.find(x => x.id === templateId); return t ? `${t.name}: ${t.values.join(', ')}` : 'Fill from template…' })() : 'Fill from template…'}
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">No template</SelectItem>
                          {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}: {t.values.join(', ')}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button type="button" size="sm" variant="outline" className="h-8" disabled={!templateId} onClick={addTemplateRows}>Add rows</Button>
                      <Button id="add-variation-row" type="button" size="sm" variant="outline" className="h-8" onClick={() => { setVariationRows(r => [...r, { name: '', price: '', cost: '', code: '' }]); touch() }}>Add blank row</Button>
                    </div>
                    {(existingVariations.length > 0 || variationRows.length > 0) ? (
                      <div className="overflow-x-auto border border-border rounded-lg">
                        <Table className="min-w-[560px]">
                          <TableHeader>
                            <TableRow>
                              <TableHead>Variation</TableHead><TableHead>Item code</TableHead><TableHead>Price (LKR)</TableHead><TableHead>Cost (LKR)</TableHead><TableHead className="w-16"/>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {existingVariations.map(v => (
                              <TableRow key={v.id} className="last:border-b-0 bg-muted/20">
                                <TableCell>{v.variationName} <span className="ml-1 text-xs text-muted-foreground">Saved</span></TableCell>
                                <TableCell className="text-muted-foreground">{v.itemCode}</TableCell>
                                <TableCell className="tabular-nums">{v.price.toLocaleString('en-LK', { minimumFractionDigits: 2 })}</TableCell>
                                <TableCell className="tabular-nums">{(v.costPrice ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}</TableCell>
                                <TableCell className="text-right"><button type="button" className="text-xs text-primary hover:underline" onClick={() => requestLeave(`/products/${v.id}`)}>Open</button></TableCell>
                              </TableRow>
                            ))}
                            {variationRows.map((r, i) => (
                              <TableRow key={i} className="last:border-b-0">
                                <TableCell className="p-2"><Input aria-label="Variation name" className="h-8 min-w-0" value={r.name} maxLength={100} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /></TableCell>
                                <TableCell className="p-2"><Input aria-label="Item code" className="h-8 min-w-0" placeholder="auto" value={r.code} maxLength={50} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, code: e.target.value } : x))} /></TableCell>
                                <TableCell className="p-2"><Input aria-label="Price" type="number" min="0" step="any" className="h-8 min-w-0" placeholder={formData.price || 'same'} value={r.price} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} /></TableCell>
                                <TableCell className="p-2"><Input aria-label="Cost" type="number" min="0" step="any" className="h-8 min-w-0" placeholder={formData.costPrice || 'same'} value={r.cost} onChange={(e) => setVariationRows(rows => rows.map((x, j) => j === i ? { ...x, cost: e.target.value } : x))} /></TableCell>
                                <TableCell className="p-2 text-right"><Button type="button" size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setVariationRows(rows => rows.filter((_, j) => j !== i)); touch() }}>Remove</Button></TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : (
                      <div className={cn('rounded-lg border border-dashed py-6 text-center text-xs', showErrors && variationsError ? 'border-destructive text-destructive' : 'border-border text-muted-foreground')} role={showErrors && variationsError ? 'alert' : undefined}>
                        {showErrors && variationsError ? variationsError : 'No variations added yet. Add a row or apply a template.'}
                      </div>
                    )}
                  </div>
                </section>
              )}

              <section className={sectionClass}>
                <div className={sectionHeader}>
                  <h2 className={sectionTitle}><Banknote className="h-3.5 w-3.5 text-muted-foreground" />Pricing &amp; tax</h2>
                  {isEdit && wac > 0 && <p className="text-xs text-muted-foreground">Average stock cost: <span className="text-foreground tabular-nums">LKR {wac.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>}
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="price" className="text-sm text-foreground mb-1.5 block">Selling price (LKR)</Label>
                      <Input id="price" type="number" min="0" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} placeholder="0.00" className="h-9 text-sm tabular-nums" data-testid="product-price" />
                      {(cappedDiscountAmount > 0 || marginPct !== null) && numericPrice > 0 && (
                        <div className="mt-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground space-y-0.5">
                          {cappedDiscountAmount > 0 && <p>Net after discount: <span className="text-foreground tabular-nums">LKR {discountedPrice.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> <span className="tabular-nums">(-LKR {cappedDiscountAmount.toFixed(2)})</span></p>}
                          {marginPct !== null && <p className={marginPct < 0 ? 'text-destructive' : 'text-foreground'}>Margin on net price: {marginPct.toFixed(1)}%</p>}
                        </div>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="costPrice" className="text-sm text-foreground mb-1.5 block">Cost price (LKR)</Label>
                      <Input id="costPrice" type="number" min="0" step="0.01" value={formData.costPrice} onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })} placeholder="Optional" className="h-9 text-sm tabular-nums" data-testid="product-cost-price" />
                      {marginPct !== null && marginPct < 0
                        ? <p className="text-xs text-destructive mt-1" role="alert">This is above the {numericCost > numericPrice ? 'selling price' : 'price after discount'}.</p>
                        : isVariable && <p className="text-xs text-muted-foreground mt-1">Used for variations with no cost of their own.</p>}
                    </div>
                    <div>
                      <Label htmlFor="taxRate" className="text-sm text-foreground mb-1.5 block">VAT rate</Label>
                      <Select value={taxRateId || 'none'} onValueChange={(v) => { setTaxRateId(!v || v === 'none' ? '' : v); touch() }}>
                        <SelectTrigger id="taxRate" className="h-9 w-full text-sm" data-testid="tax-rate-select">
                          {taxRateId ? (() => { const r = taxRates.find(t => t.id === taxRateId); return r ? `${r.name} (${r.rate}%)` : 'VAT rate' })() : <span>No VAT</span>}
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No VAT</SelectItem>
                          {taxRates.map(r => <SelectItem key={r.id} value={r.id}>{r.name} ({r.rate}%)</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">Charged only when the business is VAT registered.</p>
                    </div>
                  </div>

                  <div className="border-t border-border mt-4 pt-4">
                    <button type="button" aria-expanded={showDiscounts} onClick={() => setShowDiscounts(v => !v)} className="flex w-full items-center justify-between gap-3 text-left">
                      <div className="flex items-center gap-2">
                        <Percent className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm font-medium text-foreground">Discount rules</span>
                        {(formData.discountType || formData.maxDiscountType) && <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">Configured</span>}
                        {(discountError || capError) && showErrors && <span className="rounded-md border border-destructive/30 bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">Needs attention</span>}
                      </div>
                      {showDiscounts ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </button>
                    {showDiscounts && (
                      <div className="mt-4 grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <div><p className="text-sm font-medium text-foreground">Default discount</p><p className="text-xs text-muted-foreground">Discount applied to this product by default.</p></div>
                          <div className="grid grid-cols-2 gap-2">
                            <Select value={formData.discountType || '_none'} onValueChange={(v) => { setFormData({ ...formData, discountType: v === '_none' ? '' : (v ?? ''), discountValue: v === '_none' ? '' : formData.discountValue }); touch() }}>
                              <SelectTrigger aria-label="Default discount type" className="h-9 w-full text-sm" data-testid="product-discount-type"><SelectValue placeholder="No discount" /></SelectTrigger>
                              <SelectContent><SelectItem value="_none">No discount</SelectItem><SelectItem value="PERCENTAGE">Percentage</SelectItem><SelectItem value="FIXED">Fixed amount</SelectItem></SelectContent>
                            </Select>
                            <Input id="discountValue" aria-label="Default discount value" type="number" step="any" min="0" max={formData.discountType === 'PERCENTAGE' ? '100' : undefined} value={formData.discountValue} onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })} disabled={!formData.discountType} placeholder={formData.discountType ? 'e.g. 7.5' : 'Select type first'} className="h-9 text-sm tabular-nums" data-testid="product-discount-value" aria-invalid={showErrors && !!discountError} />
                          </div>
                          {discountError && (showErrors || formData.discountValue !== '') && <p className="text-xs text-destructive" role="alert">{discountError}</p>}
                          {formData.discountType && (
                            <div className="grid grid-cols-2 gap-2">
                              <label className="space-y-1 text-xs text-muted-foreground">Starts (optional)
                                <Input type="datetime-local" value={formData.discountStartsAt} onChange={(e) => { setFormData({ ...formData, discountStartsAt: e.target.value }); touch() }} className="h-9 text-sm" data-testid="product-discount-starts" />
                              </label>
                              <label className="space-y-1 text-xs text-muted-foreground">Ends (optional)
                                <Input type="datetime-local" min={formData.discountStartsAt || undefined} value={formData.discountEndsAt} onChange={(e) => { setFormData({ ...formData, discountEndsAt: e.target.value }); touch() }} className="h-9 text-sm" data-testid="product-discount-ends" />
                              </label>
                            </div>
                          )}
                        </div>
                        <div className="space-y-2">
                          <div><p className="text-sm font-medium text-foreground">Per-order discount cap</p><p className="text-xs text-muted-foreground">Maximum discount allowed when taking an order.</p></div>
                          <div className="grid grid-cols-2 gap-2">
                            <Select value={formData.maxDiscountType || '_none'} onValueChange={(v) => { setFormData({ ...formData, maxDiscountType: v === '_none' ? '' : (v ?? ''), maxDiscountValue: v === '_none' ? '' : formData.maxDiscountValue }); touch() }}>
                              <SelectTrigger aria-label="Discount cap type" className="h-9 w-full text-sm" data-testid="product-max-discount-type"><SelectValue placeholder="No cap" /></SelectTrigger>
                              <SelectContent><SelectItem value="_none">No cap</SelectItem><SelectItem value="PERCENTAGE">Percentage</SelectItem><SelectItem value="FIXED">Fixed amount</SelectItem></SelectContent>
                            </Select>
                            <Input id="maxDiscountValue" aria-label="Discount cap value" type="number" step="any" min="0" max={formData.maxDiscountType === 'PERCENTAGE' ? '100' : undefined} value={formData.maxDiscountValue} onChange={(e) => setFormData({ ...formData, maxDiscountValue: e.target.value })} disabled={!formData.maxDiscountType} placeholder={formData.maxDiscountType ? 'e.g. 20' : 'Select type first'} className="h-9 text-sm tabular-nums" data-testid="product-max-discount-value" aria-invalid={showErrors && !!capError} />
                          </div>
                          {capError && (showErrors || formData.maxDiscountValue !== '') && <p className="text-xs text-destructive" role="alert">{capError}</p>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className={sectionClass}>
                <div className={sectionHeader}>
                  <h2 className={sectionTitle}><Warehouse className="h-3.5 w-3.5 text-muted-foreground" />Inventory &amp; handling</h2>
                </div>
                <div className="space-y-4 p-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label htmlFor="unitId" className="text-sm text-foreground mb-1.5 block">Base unit</Label>
                      <Select value={unitId || '_piece'} onValueChange={(v) => { setUnitId(!v || v === '_piece' ? '' : v); touch() }}>
                        <SelectTrigger id="unitId" className="h-9 w-full text-sm" data-testid="product-unit">
                          {unitId ? (() => { const u = units.find(x => x.id === unitId); return u ? `${u.name} (${u.shortName})` : 'Unit' })() : 'Piece'}
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_piece">Piece</SelectItem>
                          {units.filter(u => !u.pack || u.id === unitId).map(u => <SelectItem key={u.id} value={u.id}>{u.name} ({u.shortName})</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="alertQuantity" className="text-sm text-foreground mb-1.5 block">Low-stock alert</Label>
                      <Input id="alertQuantity" type="number" min="0" step="any" className="h-9 text-sm tabular-nums" placeholder="e.g. 10" value={alertQuantity} onChange={(e) => setAlertQuantity(e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="weight" className="text-sm text-foreground mb-1.5 block">Weight per unit (kg)</Label>
                      <Input id="weight" type="number" min="0" step="any" className="h-9 text-sm tabular-nums" placeholder="e.g. 0.25" value={weight} onChange={(e) => setWeight(e.target.value)} />
                    </div>
                  </div>
                  <div className="border-t border-border pt-4 space-y-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" className="mt-0.5" checked={notForSelling} onChange={(e) => setNotForSelling(e.target.checked)} data-testid="not-for-selling" />
                      <div><span className="text-sm font-medium text-foreground block">Not for selling</span><span className="text-xs text-muted-foreground">Hide from order pickers. Can still be bought and counted.</span></div>
                    </label>
                    <div className="space-y-3">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input type="checkbox" className="mt-0.5" checked={tracksExpiry} onChange={(e) => setTracksExpiry(e.target.checked)} data-testid="tracks-expiry" />
                        <div><span className="text-sm font-medium text-foreground block">Track expiry dates</span><span className="text-xs text-muted-foreground">Require batch expiry and sell earliest-expiry first.</span></div>
                      </label>
                      {tracksExpiry && (
                        <div className="ml-7 max-w-xs">
                          <Label htmlFor="shelfLifeDays" className="text-xs text-muted-foreground mb-1 block">Default shelf life (days)</Label>
                          <Input id="shelfLifeDays" type="number" min="1" step="1" className="h-8 w-full text-sm tabular-nums" placeholder="e.g. 180" value={shelfLifeDays} onChange={(e) => setShelfLifeDays(e.target.value)} />
                          <p className="text-xs text-muted-foreground mt-1">Used to suggest expiry when stock arrives without one.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className="min-w-0 space-y-4">
              <section className={sectionClass}>
                <div className={sectionHeader}>
                  <h2 className={sectionTitle}><Image className="h-3.5 w-3.5 text-muted-foreground" />Images</h2>
                  <span className="text-xs text-muted-foreground tabular-nums">{totalImageCount} / {MAX_IMAGES}</span>
                </div>
                <div className="space-y-3 p-4">
                  {isEdit && <p className="text-xs text-muted-foreground">Photos are saved as you change them. You don't need to press Save.</p>}
                  {totalImageCount > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {savedImages.map((img, i) => {
                        const busy = busyImage === img.id
                        const tool = 'flex size-7 items-center justify-center rounded-md border border-border bg-background/95 text-foreground hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
                        return (
                          <div key={img.id} className="group relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
                            <ImageWithFallback src={img.imageUrl} className="h-full w-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground" />
                            {i === 0 && <span className="absolute left-1 top-1 rounded border border-border bg-background/95 px-1.5 py-0.5 text-xs text-foreground">Main</span>}
                            {busy && (
                              <span className="absolute inset-0 flex items-center justify-center bg-background/70" role="status" aria-label="Working on this photo">
                                <Loader2 className="h-4 w-4 animate-spin" />
                              </span>
                            )}
                            <div className="absolute inset-x-1 bottom-1 flex justify-end gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                              {i > 0 && (
                                <button type="button" disabled={busyImage !== null} aria-label={`Make photo ${i + 1} the main photo`} title="Make main" onClick={() => makeMainImage(img.id)} className={tool}>
                                  <Star className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button type="button" disabled={busyImage !== null} aria-label={`Replace photo ${i + 1}`} title="Replace" onClick={() => { replaceTargetRef.current = img.id; replaceInputRef.current?.click() }} className={tool}>
                                <Replace className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" disabled={busyImage !== null} aria-label={`Delete photo ${i + 1}`} title="Delete" onClick={() => setDeleteImageId(img.id)} className={tool}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                      {images.map((img, i) => (
                        <div key={img.url} className="relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
                          <ImageWithFallback src={img.url} className="h-full w-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground" />
                          {i === 0 && <span className="absolute left-1 top-1 rounded border border-border bg-background/95 px-1.5 py-0.5 text-xs text-foreground">Main</span>}
                          <button type="button" aria-label={`Remove new image ${i + 1}`} onClick={() => removePendingImage(i)} className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full border border-border bg-background/90 text-foreground hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {busyImage === 'add' && (
                        <div className="flex aspect-square items-center justify-center rounded-md border border-dashed border-border bg-muted/40" role="status" aria-label="Uploading photos">
                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        </div>
                      )}
                    </div>
                  )}
                  {totalImageCount < MAX_IMAGES ? (
                    <button type="button" disabled={busyImage !== null} onClick={() => fileInputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border py-5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-muted/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                      <UploadIcon className="h-4 w-4" />
                      {totalImageCount === 0 ? 'Add images' : 'Add more images'}
                    </button>
                  ) : (
                    <p className="text-xs text-muted-foreground">Maximum of {MAX_IMAGES} images reached. Delete one to add another.</p>
                  )}
                  <input ref={fileInputRef} type="file" multiple accept="image/*" aria-label="Choose images" onChange={handleFileChange} className="hidden" />
                  <input ref={replaceInputRef} type="file" accept="image/*" aria-label="Choose a replacement image" onChange={handleReplaceChange} className="hidden" />
                </div>
              </section>

              <section className={sectionClass}>
                <button type="button" aria-expanded={showSpecs} onClick={() => setShowSpecs(v => !v)} className={cn(sectionHeader, 'w-full text-left', showSpecs ? '' : 'border-b-0')}>
                  <span className={sectionTitle}>
                    <ListChecks className="h-3.5 w-3.5 text-muted-foreground" />Specifications
                    <span className="text-xs font-normal text-muted-foreground tabular-nums">({specifications.length})</span>
                  </span>
                  {showSpecs ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </button>
                {showSpecs && (
                  <div className="space-y-2 p-4">
                    {specifications.length === 0 && <p className="text-xs text-muted-foreground">Extra attributes, for example Colour: Red.</p>}
                    {specifications.map((spec, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input aria-label={`Specification ${index + 1} attribute`} value={spec.key} onChange={(e) => { const updated = [...specifications]; updated[index] = { ...updated[index], key: e.target.value }; setSpecifications(updated) }} placeholder="Attribute" className="h-8 min-w-0 flex-1 text-sm" />
                        <Input aria-label={`Specification ${index + 1} value`} value={spec.value} onChange={(e) => { const updated = [...specifications]; updated[index] = { ...updated[index], value: e.target.value }; setSpecifications(updated) }} placeholder="Value" className="h-8 min-w-0 flex-1 text-sm" />
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove specification ${index + 1}`} className="size-7 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => { setSpecifications(specifications.filter((_, i) => i !== index)); touch() }}><XIcon className="h-3.5 w-3.5" /></Button>
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => { setSpecifications([...specifications, { key: '', value: '', sortOrder: specifications.length }]); touch() }}><PlusIcon className="h-3.5 w-3.5" />Add specification</Button>
                  </div>
                )}
              </section>

              <section className={sectionClass}>
                <div className={sectionHeader}>
                  <h2 className={sectionTitle}><Tag className="h-3.5 w-3.5 text-muted-foreground" />Search tags</h2>
                </div>
                <div className="p-4">
                  <Label htmlFor="tags" className="sr-only">Search tags</Label>
                  <Input id="tags" value={formData.tags} onChange={(e) => setFormData({ ...formData, tags: e.target.value })} placeholder="Comma-separated keywords" className="h-9 text-sm" />
                  <p className="mt-1 text-xs text-muted-foreground">Extra words that help staff find this product.</p>
                </div>
              </section>
            </div>
          </div>

        </form>
      </div>

      <div className="mt-4 flex shrink-0 items-center gap-4 border-t border-border pt-3">
        <p
          className={cn('min-w-0 flex-1 text-xs', showBlockers ? 'text-destructive' : 'text-muted-foreground')}
          role={showBlockers ? 'alert' : 'status'}
        >
          {formBlockers[0] ?? 'Ready to save.'}
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <Button type="button" variant="ghost" className="shrink-0 whitespace-nowrap" onClick={() => requestLeave(backPath)}>Cancel</Button>
          {!isEdit && !isVariable && (
            <Button
              type="button"
              variant="outline"
              className="shrink-0 whitespace-nowrap"
              disabled={submitting}
              onClick={() => {
                submitIntentRef.current = 'save-and-stock'
                document.querySelector<HTMLFormElement>('#product-form')?.requestSubmit()
              }}
            >
              {submitting && savingIntent === 'save-and-stock' ? 'Saving...' : 'Create & Add Stock'}
            </Button>
          )}
          <Button type="submit" form="product-form" className="shrink-0 whitespace-nowrap" disabled={submitting} data-testid="product-submit" onClick={() => { submitIntentRef.current = 'save' }}>
            {submitting && (isEdit || savingIntent === 'save') ? 'Saving...' : isEdit ? 'Update Product' : 'Create Product'}
          </Button>
        </div>
      </div>

      <Dialog open={saveTasks !== null} onOpenChange={open => { if (!open && !submitting) setSaveTasks(null) }}>
        <DialogContent showCloseButton={false} className="max-w-sm gap-3 rounded-2xl p-3">
          <DialogTitle className="sr-only">{isEdit ? 'Updating product' : 'Creating product'}</DialogTitle>
          {saveTasks && <TaskProgress tasks={saveTasks} title={isEdit ? 'Updating product' : 'Creating product'} className="border-0 p-0" />}
          {saveTasks?.some(t => t.status === 'error') && (
            <Button variant="outline" size="sm" className="self-end" onClick={() => setSaveTasks(null)}>Back to form</Button>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={quickOpen} onOpenChange={open => { if (!open) closeQuickAdd() }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{quickKind === 'category' ? 'New category' : 'New brand'}</DialogTitle>
            <DialogDescription>It is added to the list and selected on this product.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitQuickAdd} noValidate className="space-y-3">
            <div>
              <Label htmlFor="quick-add-name" className="text-sm text-foreground mb-1.5 block">Name</Label>
              <Input id="quick-add-name" autoFocus value={quickName} onChange={e => { setQuickName(e.target.value); setQuickError('') }} maxLength={100} className="h-9 text-sm" aria-invalid={!!quickError} data-testid="quick-add-name" />
              {quickError && <p className="mt-1 text-xs text-destructive" role="alert">{quickError}</p>}
            </div>
            {quickKind === 'category' && (
              <div>
                <Label htmlFor="quick-add-subs" className="text-sm text-foreground mb-1.5 block">Sub-categories <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input id="quick-add-subs" value={quickSubs} onChange={e => setQuickSubs(e.target.value)} placeholder="Separate with commas" className="h-9 text-sm" data-testid="quick-add-subs" />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeQuickAdd}>Cancel</Button>
              <Button type="submit" disabled={quickSaving} data-testid="quick-add-save">{quickSaving ? 'Adding…' : 'Add'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteImageId !== null} onOpenChange={open => { if (!open) setDeleteImageId(null) }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
            <AlertDialogDescription>
              It is removed from the product right away and can't be restored.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={deleteSavedImage} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete photo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={leaveTo !== null} onOpenChange={open => { if (!open) setLeaveTo(null) }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes to this product. If you leave now, they will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (leaveTo) navigate(leaveTo) }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
