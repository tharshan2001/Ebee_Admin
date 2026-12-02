import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Package, Trash2, AlertTriangle } from 'lucide-react'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { PlusIcon, XIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from '@animateicons/react/lucide'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { comboService } from '@/services/comboService'
import { DownloadButtons } from '@/components/DownloadButtons'
import { productService, type ProductResponse } from '@/services/productService'
import type {
  ComboResponse, ComboRequest, ComboItemRequest, ComboRuleRequest,
  ComboRuleType, DiscountType,
} from '@/types/combo'

interface ComboItemForm {
  productId: string
  productName: string
  productItemCode: string
  productPrice: number
  productCost: number
  stock: number | null
  quantity: number
}

interface ComboFormState {
  name: string
  description: string
  itemCode: string
  sellingPrice: string
  profitPercent: string
  items: ComboItemForm[]
  ruleType: ComboRuleType | ''
  freeProductId: string
  discountType: DiscountType | ''
  discountValue: string
}

const emptyForm: ComboFormState = {
  name: '',
  description: '',
  itemCode: '',
  sellingPrice: '',
  profitPercent: '',
  items: [],
  ruleType: '',
  freeProductId: '',
  discountType: '',
  discountValue: '',
}

function ruleBadge(combo: ComboResponse) {
  if (!combo.rule) return <Badge variant="outline" className="text-xs">Bundle</Badge>
  if (combo.rule.ruleType === 'FREE_PRODUCT') {
    return <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 bg-emerald-50">Free Product</Badge>
  }
  if (combo.rule.ruleType === 'DISCOUNT') {
    const label = combo.rule.discountType === 'PERCENTAGE'
      ? `${combo.rule.discountValue}% off`
      : `LKR ${combo.rule.discountValue} off`
    return <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 bg-amber-50">{label}</Badge>
  }
  return null
}

function comboCost(items: ComboItemForm[]): number {
  return items.reduce((sum, i) => sum + i.productCost * i.quantity, 0)
}

/** How many combos the stock of its items allows (the scarcest item decides). */
function canMake(items: ComboItemForm[]): number | null {
  if (items.length === 0 || items.some(i => i.stock == null)) return null
  return Math.max(0, Math.floor(Math.min(...items.map(i => (i.stock as number) / i.quantity))))
}

const round2 = (n: number) => Math.round(n * 100) / 100

function comboTotal(items: ComboItemForm[]): number {
  return items.reduce((sum, i) => sum + i.productPrice * i.quantity, 0)
}

export default function Combos() {
  const [combos, setCombos] = useState<ComboResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const pageSize = 10

  const [searchParams, setSearchParams] = useSearchParams()
  // "Combo" on the product form lands here with ?new=1 to start a new one.
  const [dialogOpen, setDialogOpen] = useState(() => searchParams.get('new') === '1')
  const [dialogMode, setDialogMode] = useState<'create' | 'edit'>('create')
  const [editComboId, setEditComboId] = useState<string | null>(null)
  const [form, setForm] = useState<ComboFormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [cloneWarning, setCloneWarning] = useState(false)
  const [pendingEditCombo, setPendingEditCombo] = useState<ComboResponse | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<ComboResponse | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [viewCombo, setViewCombo] = useState<ComboResponse | null>(null)
  const [allProducts, setAllProducts] = useState<ProductResponse[]>([])

  const productsById = useMemo(() => {
    const map: Record<string, ProductResponse> = {}
    for (const p of allProducts) map[p.id] = p
    return map
  }, [allProducts])

  useEffect(() => {
    if (viewCombo) {
      productService.getActiveProducts().then(setAllProducts).catch(() => {})
    }
  }, [viewCombo])

  const [productSearch, setProductSearch] = useState('')
  const [searchingProducts, setSearchingProducts] = useState(false)
  const [searchedProducts, setSearchedProducts] = useState<ProductResponse[]>([])
  const [activeProductIndex, setActiveProductIndex] = useState<number | null>(null)
  const productSearchIdRef = useRef(0)
  const productsRef = useRef<HTMLDivElement>(null)

  const [freeProductSearch, setFreeProductSearch] = useState('')
  const [searchingFreeProduct, setSearchingFreeProduct] = useState(false)
  const [searchedFreeProducts, setSearchedFreeProducts] = useState<ProductResponse[]>([])
  const [showFreeProductDropdown, setShowFreeProductDropdown] = useState(false)
  const freeProductSearchIdRef = useRef(0)
  const freeProductRef = useRef<HTMLDivElement>(null)

  const loadCombos = useCallback(async () => {
    setLoading(true)
    try {
      const data = await comboService.getAllCombos(page, pageSize, debouncedSearch || undefined)
      setCombos(data.content)
      setTotalPages(data.totalPages)
      setTotalElements(data.totalElements)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      setError(axiosErr.response?.data?.message || 'Failed to load combos')
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch])

  useEffect(() => {
    loadCombos() // eslint-disable-line react-hooks/set-state-in-effect
  }, [loadCombos])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const searchId = ++productSearchIdRef.current
    const timer = setTimeout(() => {
      if (productSearch.trim()) {
        setSearchingProducts(true)
        productService.searchProductsAdvanced(productSearch.trim())
          .then(results => { if (searchId === productSearchIdRef.current) setSearchedProducts(results) })
          .catch(() => { if (searchId === productSearchIdRef.current) setSearchedProducts([]) })
          .finally(() => { if (searchId === productSearchIdRef.current) setSearchingProducts(false) })
      } else {
        setSearchedProducts([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [productSearch])

  useEffect(() => {
    const searchId = ++freeProductSearchIdRef.current
    const timer = setTimeout(() => {
      if (freeProductSearch.trim()) {
        setSearchingFreeProduct(true)
        productService.searchProductsAdvanced(freeProductSearch.trim())
          .then(results => { if (searchId === freeProductSearchIdRef.current) setSearchedFreeProducts(results) })
          .catch(() => { if (searchId === freeProductSearchIdRef.current) setSearchedFreeProducts([]) })
          .finally(() => { if (searchId === freeProductSearchIdRef.current) setSearchingFreeProduct(false) })
      } else {
        setSearchedFreeProducts([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [freeProductSearch])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (productsRef.current && !productsRef.current.contains(e.target as Node)) setActiveProductIndex(null)
      if (freeProductRef.current && !freeProductRef.current.contains(e.target as Node)) setShowFreeProductDropdown(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const openCreateDialog = () => {
    setDialogMode('create')
    setEditComboId(null)
    setForm(emptyForm)
    setCloneWarning(false)
    setPendingEditCombo(null)
    setFreeProductSearch('')
    setShowFreeProductDropdown(false)
    setDialogOpen(true)
  }

  useEffect(() => {
    if (searchParams.get('new') === '1') setSearchParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openEditDialog = (combo: ComboResponse) => {
    if (combo.items.length > 0 || combo.rule) {
      setPendingEditCombo(combo)
      setCloneWarning(true)
      return
    }
    populateEditForm(combo)
  }

  const populateEditForm = (combo: ComboResponse) => {
    setDialogMode('edit')
    setEditComboId(combo.id)
    setCloneWarning(false)
    setPendingEditCombo(null)
    setForm({
      name: combo.name,
      description: combo.description || '',
      itemCode: combo.itemCode || '',
      sellingPrice: combo.sellingPrice != null ? String(combo.sellingPrice) : '',
      profitPercent: combo.profitPercent != null ? String(combo.profitPercent) : '',
      items: combo.items.map(i => ({
        productId: i.productId,
        productName: i.productName,
        productItemCode: i.productItemCode,
        productPrice: i.productPrice,
        productCost: i.productCostPrice ?? 0,
        stock: i.availableStock,
        quantity: i.quantity,
      })),
      ruleType: combo.rule?.ruleType || '',
      freeProductId: combo.rule?.freeProductId || '',
      discountType: combo.rule?.discountType || '',
      discountValue: combo.rule?.discountValue?.toString() || '',
    })
    if (combo.rule?.ruleType === 'FREE_PRODUCT' && combo.rule?.freeProductName) {
      setFreeProductSearch(`${combo.rule.freeProductName} (${combo.rule.freeProductItemCode})`)
    } else {
      setFreeProductSearch('')
    }
    setShowFreeProductDropdown(false)
    setDialogOpen(true)
  }

  const confirmCloneEdit = () => {
    if (pendingEditCombo) {
      populateEditForm(pendingEditCombo)
    }
  }

  const addProduct = (product: ProductResponse) => {
    if (form.items.some(i => i.productId === product.id)) {
      toast.error('Product already added')
      return
    }
    setForm(prev => ({
      ...prev,
      items: [...prev.items, {
        productId: product.id,
        productName: product.name,
        productItemCode: product.itemCode,
        productPrice: product.price,
        productCost: product.costPrice ?? 0,
        stock: product.inventory?.availableQuantity ?? 0,
        quantity: 1,
      }],
    }))
    setProductSearch('')
    setActiveProductIndex(null)
  }

  const updateItemQuantity = (index: number, qty: number) => {
    setForm(prev => ({
      ...prev,
      items: prev.items.map((item, i) => i === index ? { ...item, quantity: Math.max(0.001, qty) } : item),
    }))
  }

  const removeItem = (index: number) => {
    setForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }))
  }

  const canSave = form.name.trim() && form.items.length > 0 && !saving

  const buildRequest = (): ComboRequest => {
    const items: ComboItemRequest[] = form.items.map(i => ({
      productId: i.productId,
      quantity: i.quantity,
    }))

    let rule: ComboRuleRequest | null = null
    if (form.ruleType === 'FREE_PRODUCT' && form.freeProductId) {
      rule = { ruleType: 'FREE_PRODUCT', freeProductId: form.freeProductId }
    } else if (form.ruleType === 'DISCOUNT' && form.discountType && form.discountValue) {
      rule = {
        ruleType: 'DISCOUNT',
        discountType: form.discountType,
        discountValue: parseFloat(form.discountValue),
      }
    }

    return {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      itemCode: form.itemCode.trim() || undefined,
      sellingPrice: form.sellingPrice ? parseFloat(form.sellingPrice) : null,
      profitPercent: form.sellingPrice && form.profitPercent ? parseFloat(form.profitPercent) : null,
      items,
      rule,
    }
  }

  const handleSave = async () => {
    if (!canSave) return
    setSaving(true)
    setError(null)
    try {
      const request = buildRequest()
      if (dialogMode === 'edit' && editComboId) {
        await comboService.updateCombo(editComboId, request)
        toast.success('Combo updated — a new clone was created')
      } else {
        await comboService.createCombo(request)
        toast.success('Combo created')
      }
      setDialogOpen(false)
      await loadCombos()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to save combo'
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError(null)
    try {
      await comboService.deleteCombo(deleteTarget.id)
      setDeleteTarget(null)
      await loadCombos()
      toast.success('Combo deactivated')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message || 'Failed to delete combo'
      setError(msg)
      toast.error(msg)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-3 space-y-3">
        {error && (
          <div className="p-3 bg-destructive/10 text-destructive rounded-xl text-sm border border-destructive/20">
            {error}
          </div>
        )}

        <div className="flex items-end gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search combos..."
              className="pl-8 h-8 text-sm"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <DownloadButtons path="combos" className="ml-auto" />
          <Button onClick={openCreateDialog} className="h-9 gap-1.5 rounded-xl px-5" data-testid="combo-create-button">
            <PlusIcon className="h-3.5 w-3.5" />
            Create Combo
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-border/50 shadow-sm rounded-2xl overflow-hidden">
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <tr className="border-b border-border/50 text-xs text-muted-foreground">
                  <TableHead className="w-[60px] font-medium">#</TableHead>
                  <TableHead className="font-medium">Name</TableHead>
                  <TableHead className="font-medium">Item code</TableHead>
                  <TableHead className="font-medium">Items</TableHead>
                  <TableHead className="text-right font-medium">Can be made</TableHead>
                  <TableHead className="font-medium">Rule</TableHead>
                  <TableHead className="text-right font-medium">Price</TableHead>
                  <TableHead className="text-right w-[140px] font-medium">Actions</TableHead>
                </tr>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-0">
                {loading ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={8}><div className="py-8"><Skeleton className="h-8 w-full rounded-lg" /></div></TableCell>
                  </tr>
                ) : combos.length === 0 ? (
                  <tr className="border-b border-border/50">
                    <TableCell colSpan={8}>
                      <div className="flex flex-col items-center justify-center py-14 text-center">
                        <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
                          <Package className="h-7 w-7 text-muted-foreground" />
                        </div>
                        <EmptyState icon={Package} title="No combos yet" size="sm" />
                        <p className="text-xs text-muted-foreground mt-1">Create your first combo above</p>
                      </div>
                    </TableCell>
                  </tr>
                ) : (
                  combos.map((combo, idx) => (
                    <tr key={combo.id} className="border-b border-border/50 transition-colors hover:bg-muted/30">
                      <TableCell className="text-xs tabular-nums text-muted-foreground">{page * pageSize + idx + 1}</TableCell>
                      <TableCell>
                        <div>
                          <span className="text-sm font-medium">{combo.name}</span>
                          {combo.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{combo.description}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{combo.itemCode ?? '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{combo.items.length}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{combo.availableQuantity ?? '-'}</TableCell>
                      <TableCell>{ruleBadge(combo)}</TableCell>
                      <TableCell className="text-right text-sm font-medium tabular-nums">
                        LKR {combo.comboPrice.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setViewCombo(combo)}
                            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                            title="View combo details"
                          >
                            <ExternalLinkIcon className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditDialog(combo)}
                            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                            title="Edit (clones new combo)"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(combo)}
                            className="size-7 rounded-lg text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </tr>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 border-t border-border/50 py-2.5 flex items-center justify-between text-sm text-muted-foreground">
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
                    className="min-w-9 h-8 text-xs"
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

      {/* Clone warning dialog */}
      <AlertDialog open={cloneWarning} onOpenChange={setCloneWarning}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Edit creates a clone
            </AlertDialogTitle>
            <AlertDialogDescription>
              This combo has been configured with items or a rule. Editing it will create a <strong>new combo</strong> and deactivate the old one. Existing orders referencing the old combo will keep working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setCloneWarning(false); setPendingEditCombo(null) }}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmCloneEdit}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[calc(100vw-2rem)] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialogMode === 'edit' ? 'Edit Combo' : 'Create Combo'}</DialogTitle>
            <DialogDescription>
              {dialogMode === 'edit'
                ? 'This will create a new clone and deactivate the old combo.'
                : 'Add products and optionally configure a rule (free product or discount).'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="combo-code">Item code</Label>
              <Input
                id="combo-code"
                className="h-8 text-sm"
                value={form.itemCode}
                onChange={e => setForm(prev => ({ ...prev, itemCode: e.target.value }))}
                placeholder="Leave empty to number it automatically"
                maxLength={50}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="combo-name">Name</Label>
              <Input
                id="combo-name"
                className="h-8 text-sm"
                value={form.name}
                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Summer Bundle"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="combo-desc">Description (optional)</Label>
              <Input
                id="combo-desc"
                className="h-8 text-sm"
                value={form.description}
                onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Short description"
              />
            </div>

            {/* Product items */}
            <div className="space-y-1.5">
              <Label>Products</Label>
              {form.items.length > 0 && (
                <div className="space-y-1">
                  {form.items.map((item, idx) => (
                    <div key={item.productId} className="flex items-center gap-2 p-2 rounded-lg bg-muted/40 border border-border/50">
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium">{item.productName}</span>{' '}
                        <span className="text-xs text-muted-foreground">{item.productItemCode} &middot; LKR {item.productPrice.toLocaleString()} &middot; cost {item.productCost.toLocaleString()}{item.stock != null ? ` · ${item.stock} in stock` : ''}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Input step="any"
                          type="number"
                          min={0.001}
                          className="h-7 w-16 text-xs text-center rounded-lg"
                          value={item.quantity}
                          onChange={e => updateItemQuantity(idx, parseFloat(e.target.value) || 1)}
                        />
                        <Button
                          variant="ghost" size="icon-sm"
                          className="size-6 rounded-lg text-muted-foreground hover:text-destructive"
                          onClick={() => removeItem(idx)}
                        >
                          <XIcon className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative" ref={productsRef}>
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search products to add..."
                  className="pl-8 h-8 text-sm"
                  value={productSearch}
                  onChange={e => { setProductSearch(e.target.value); setActiveProductIndex(0) }}
                  onFocus={() => setActiveProductIndex(0)}
                />
                {searchedProducts.length > 0 && activeProductIndex !== null && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-card border border-border/50 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                    {searchedProducts.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 transition-colors text-sm"
                        onMouseDown={(e) => { e.preventDefault(); addProduct(p) }}
                      >
                        <div className="flex-1 min-w-0">
                          <span className="font-medium">{p.name}</span>
                          <span className="text-xs text-muted-foreground">{p.itemCode} &middot; LKR {p.price.toLocaleString()}</span>
                        </div>
                        {p.inventory && (
                          <Badge variant="outline" className="text-xs shrink-0">
                            {p.inventory.availableQuantity} in stock
                          </Badge>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {searchingProducts && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-card border border-border/50 rounded-xl shadow-lg p-3 text-xs text-muted-foreground">
                    Searching...
                  </div>
                )}
              </div>

              {form.items.length > 0 && (() => {
                const cost = comboCost(form.items)
                const sum = comboTotal(form.items)
                const make = canMake(form.items)
                return (
                  <div className="mt-3 grid grid-cols-3 gap-3 rounded-lg border border-border/50 p-3">
                    <div className="space-y-1">
                      <Label htmlFor="combo-margin" className="text-xs">Profit margin %</Label>
                      <Input id="combo-margin" type="number" step="any" className="h-8 text-sm" value={form.profitPercent}
                        placeholder="e.g. 15"
                        onChange={e => {
                          const v = e.target.value
                          setForm(prev => ({ ...prev, profitPercent: v, sellingPrice: v !== '' && cost > 0 ? String(round2(cost * (1 + parseFloat(v) / 100))) : prev.sellingPrice }))
                        }} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="combo-selling" className="text-xs">Selling price (LKR)</Label>
                      <Input id="combo-selling" type="number" min="0" step="any" className="h-8 text-sm" value={form.sellingPrice}
                        placeholder={`${sum.toLocaleString()} (sum of products)`}
                        onChange={e => {
                          const v = e.target.value
                          setForm(prev => ({ ...prev, sellingPrice: v, profitPercent: v !== '' && cost > 0 ? String(round2((parseFloat(v) / cost - 1) * 100)) : v === '' ? '' : prev.profitPercent }))
                        }} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground block">Can be made now</span>
                      <span className="text-sm font-semibold tabular-nums">{make == null ? '-' : make}</span>
                    </div>
                    <p className="col-span-3 text-xs text-muted-foreground">
                      Cost of the items: LKR {cost.toLocaleString()}. Leave the selling price empty to charge the sum of the product prices (LKR {sum.toLocaleString()}). An offer below applies on top.
                    </p>
                  </div>
                )
              })()}
            </div>

            {/* Rule */}
            <div className="space-y-1.5">
              <Label>Rule (optional)</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={form.ruleType === '' ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setForm(prev => ({ ...prev, ruleType: '', freeProductId: '', discountType: '', discountValue: '' }))}
                >
                  None
                </Button>
                <Button
                  type="button"
                  variant={form.ruleType === 'FREE_PRODUCT' ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setForm(prev => ({ ...prev, ruleType: 'FREE_PRODUCT', discountType: '', discountValue: '' }))}
                >
                  Free Product
                </Button>
                <Button
                  type="button"
                  variant={form.ruleType === 'DISCOUNT' ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setForm(prev => ({ ...prev, ruleType: 'DISCOUNT', freeProductId: '' }))}
                >
                  Discount
                </Button>
              </div>

              {form.ruleType === 'FREE_PRODUCT' && (
                <div className="space-y-1.5">
                  <Label>Free Product</Label>
                  <div className="relative" ref={freeProductRef}>
                    <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search for free product..."
                      className="pl-8 h-8 text-sm"
                      value={freeProductSearch}
                      onChange={e => { setFreeProductSearch(e.target.value); setShowFreeProductDropdown(true) }}
                      onFocus={() => setShowFreeProductDropdown(true)}
                    />
                    {showFreeProductDropdown && (
                      <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-card border border-border/50 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {searchingFreeProduct ? (
                          <div className="p-3 text-center text-xs text-muted-foreground">Searching...</div>
                        ) : searchedFreeProducts.length === 0 && freeProductSearch.trim() ? (
                          <div className="p-3 text-center text-xs text-muted-foreground">No products found</div>
                        ) : searchedFreeProducts.length === 0 && !freeProductSearch.trim() ? (
                          <div className="p-3 text-center text-xs text-muted-foreground">Start typing to search products...</div>
                        ) : searchedFreeProducts.map(p => (
                          <button
                            key={p.id}
                            type="button"
                            className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 transition-colors text-sm"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setForm(prev => ({ ...prev, freeProductId: p.id }))
                              setFreeProductSearch(`${p.name} (${p.itemCode})`)
                              setShowFreeProductDropdown(false)
                            }}
                          >
                            <div className="flex-1 min-w-0">
                              <span className="font-medium">{p.name}</span>
                              <span className="text-xs text-muted-foreground">{p.itemCode} &middot; LKR {p.price.toLocaleString()}</span>
                            </div>
                            {p.inventory && (
                              <Badge variant="outline" className="text-xs shrink-0">
                                {p.inventory.availableQuantity} in stock
                              </Badge>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {form.ruleType === 'DISCOUNT' && (
                <div className="flex gap-2">
                   <Select value={form.discountType} onValueChange={v => setForm(prev => ({ ...prev, discountType: (v ?? '') as DiscountType }))}>
                    <SelectTrigger className="h-8 text-sm w-32">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                      <SelectItem value="FIXED">Fixed (LKR)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="h-8 text-sm flex-1"
                    placeholder={form.discountType === 'PERCENTAGE' ? 'e.g. 10' : 'e.g. 500'}
                    value={form.discountValue}
                    onChange={e => setForm(prev => ({ ...prev, discountValue: e.target.value }))}
                  />
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button className="rounded-lg" onClick={handleSave} disabled={!canSave}>
              {saving ? 'Saving...' : dialogMode === 'edit' ? 'Clone & Save' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Combo</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deactivate <strong>{deleteTarget?.name}</strong>? It will be hidden from new orders. Existing orders referencing it will continue to work. You can re-create it later.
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

      {/* View combo detail modal */}
      <Dialog open={!!viewCombo} onOpenChange={open => { if (!open) setViewCombo(null) }}>
        <DialogContent className="sm:max-w-[calc(100vw-2rem)] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewCombo?.name}</DialogTitle>
            {viewCombo?.description && (
              <DialogDescription>{viewCombo.description}</DialogDescription>
            )}
          </DialogHeader>

          {viewCombo && (
            <div className="space-y-4 py-2">
              {/* Price + status */}
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground">Combo Price</p>
                  <p className="text-lg font-semibold tabular-nums">LKR {viewCombo.comboPrice.toLocaleString()}</p>
                </div>
                <Badge variant="outline" className={viewCombo.isActive ? 'border-emerald-300 text-emerald-700 bg-emerald-50' : 'border-red-300 text-red-700 bg-red-50'}>
                  {viewCombo.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>

              <div className="h-px bg-border/50" />

              {/* Items */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Items ({viewCombo.items.length})</p>
                <div className="space-y-1.5">
                  {viewCombo.items.map(item => {
                    const product = productsById[item.productId]
                    return (
                      <div key={item.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/30 border border-border/50">
                        <div className="w-8 h-8 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                          <ImageWithFallback src={product?.imageUrls?.[0]} alt={item.productName} className="w-full h-full object-cover" fallbackClassName="w-4 h-4 text-muted-foreground/40" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium">{item.productName}</span>
                          <span className="text-xs text-muted-foreground">{item.productItemCode}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xs text-muted-foreground">x{item.quantity}</span>
                          <p className="text-xs font-medium tabular-nums">LKR {item.lineTotal.toLocaleString()}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Rule */}
              {viewCombo.rule && (
                <>
                  <div className="h-px bg-border/50" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">Rule</p>
                    <div className="p-2.5 rounded-xl bg-muted/30 border border-border/50">
                      {viewCombo.rule.ruleType === 'FREE_PRODUCT' && (
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 bg-emerald-50">Free Product</Badge>
                          <span className="text-sm">{viewCombo.rule.freeProductName}</span>
                          <span className="text-xs text-muted-foreground">({viewCombo.rule.freeProductItemCode})</span>
                        </div>
                      )}
                      {viewCombo.rule.ruleType === 'DISCOUNT' && (
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 bg-amber-50">Discount</Badge>
                          <span className="text-sm">
                            {viewCombo.rule.discountType === 'PERCENTAGE'
                              ? `${viewCombo.rule.discountValue}% off`
                              : `LKR ${viewCombo.rule.discountValue} off`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setViewCombo(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
