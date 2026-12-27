import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { ProductPicker } from '@/components/combo/ProductPicker'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/lib/toast'
import { categoryService } from '@/services/categoryService'
import { shopSettingsService, problemOf, type Banner, type BannerProduct } from '@/services/shopSettingsService'

const PICKED = '/?banner='
const MOST = 100
const blank = { title: '', link: '', sortOrder: '0', active: true, startsAt: '', endsAt: '', products: [] as BannerProduct[] }
type Form = typeof blank
const categoryLink = (name: string) => `/?category=${encodeURIComponent(name)}`

export default function Banners() {
  const [list, setList] = useState<Banner[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<string>()
  const [form, setForm] = useState<Form>(blank)
  const [image, setImage] = useState<File | null>(null)
  const [removing, setRemoving] = useState<Banner | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(() => shopSettingsService.banners()
    .then(setList)
    .catch((err) => toast.error(problemOf(err, 'Could not load the banners')))
    .finally(() => setLoading(false)), [])
  useEffect(() => {
    load()
    categoryService.getAll().then((all) => setCategories(all.map((c) => c.name))).catch(() => {})
  }, [load])

  const start = (banner?: Banner) => {
    setEditing(banner?.id)
    setForm(banner ? {
      title: banner.title, link: banner.link ?? '', sortOrder: String(banner.sortOrder), active: banner.active,
      startsAt: banner.startsAt?.slice(0, 16) ?? '', endsAt: banner.endsAt?.slice(0, 16) ?? '',
      products: banner.products,
    } : blank)
    setImage(null)
    setError('')
    setOpen(true)
  }
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  const picking = form.link.startsWith(PICKED)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (picking && !form.products.length) return setError('Choose at least one product')
    setSaving(true)
    setError('')
    try {
      const saved = await shopSettingsService.saveBanner({
        title: form.title.trim(), link: form.link || null, sortOrder: Number(form.sortOrder) || 0, active: form.active,
        startsAt: form.startsAt || null, endsAt: form.endsAt || null,
        productIds: picking ? form.products.map((p) => p.id) : [],
      }, editing)
      // A picture that is refused leaves the banner saved, so the next try edits it rather than adding another.
      setEditing(saved.id)
      if (image) await shopSettingsService.bannerImage(saved.id, image)
      toast.success('Banner saved')
      setOpen(false)
    } catch (err) {
      setError(problemOf(err, 'Could not save the banner'))
    } finally {
      setSaving(false)
      load()
    }
  }

  const remove = async () => {
    if (!removing) return
    const banner = removing
    setRemoving(null)
    try {
      await shopSettingsService.removeBanner(banner.id)
      await load()
      toast.success('Banner removed')
    } catch (err) {
      toast.error(problemOf(err, 'Could not remove it'))
    }
  }

  const leadsTo = ({ link, products }: Banner) => (!link ? 'Nowhere'
    : link.startsWith(PICKED) ? `${products.length} chosen ${products.length === 1 ? 'product' : 'products'}`
    : link === '/?offers=true' ? 'Deals'
      : categories.find((c) => categoryLink(c) === link) ?? link)

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => start()}><Plus className="h-3.5 w-3.5" />New banner</Button>
      </div>
      <DataTable
        rows={list}
        getRowKey={(b) => b.id}
        loading={loading}
        empty={<p className="py-12 text-center text-sm text-muted-foreground">No banners yet.</p>}
        columns={[
          { id: 'picture', header: 'Picture', width: 'w-[140px]', cell: (b) => (b.imageUrl
            ? <img src={b.imageUrl} alt="" className="h-12 w-28 rounded-md object-cover" />
            : <span className="text-xs text-muted-foreground">None</span>) },
          { id: 'title', header: 'Words', cell: (b) => <span className="font-medium">{b.title}</span> },
          { id: 'link', header: 'Tapping it opens', cell: (b) => leadsTo(b) },
          { id: 'order', header: 'Order', width: 'w-[80px]', cell: (b) => <span className="tabular-nums">{b.sortOrder}</span> },
          { id: 'on', header: 'Status', width: 'w-[80px]', cell: (b) => (b.active ? 'On' : 'Off') },
          { id: 'edit', header: '', width: 'w-[90px]', cell: (b) => (
            <div className="flex gap-1">
              <Button size="icon-sm" variant="ghost" aria-label={`Edit ${b.title}`} onClick={() => start(b)}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Remove ${b.title}`} onClick={() => setRemoving(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          ) },
        ]}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit banner' : 'New banner'}</DialogTitle>
            <DialogDescription>Shown at the top of the shop, lowest order first.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="b-title">Words on the banner</Label>
              <Input id="b-title" required maxLength={120} value={form.title} onChange={(e) => set('title', e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="b-image">Picture (JPEG, PNG or WebP, under 2 MB)</Label>
              <Input id="b-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-link">Tapping it opens</Label>
              <select id="b-link" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={picking ? PICKED : form.link} onChange={(e) => set('link', e.target.value)}>
                <option value="">Nowhere</option>
                <option value="/?offers=true">Deals</option>
                <option value={PICKED}>Chosen products</option>
                {categories.map((c) => <option key={c} value={categoryLink(c)}>{c}</option>)}
                {form.link && !picking && form.link !== '/?offers=true' && !categories.some((c) => categoryLink(c) === form.link)
                  && <option value={form.link}>{form.link}</option>}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-order">Order</Label>
              <Input id="b-order" type="number" step="1" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
            </div>
            {picking && (
              // Enter in the search box picks a result; it must never save the banner.
              <div className="col-span-2 space-y-2" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault() }}>
                {form.products.length < MOST ? (
                  <ProductPicker ariaLabel="Search products to add" placeholder="Search by name or item code..."
                    excludeIds={form.products.map((p) => p.id)}
                    onSelect={(p) => set('products', [...form.products, { id: p.id, name: p.name, itemCode: p.itemCode }])} />
                ) : <p className="text-xs text-muted-foreground">A banner holds up to {MOST} products.</p>}
                {form.products.length > 0 && (
                  <ul aria-label="Chosen products" className="max-h-40 divide-y divide-border overflow-y-auto rounded-md border border-border">
                    {form.products.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 py-1 pl-3 pr-1 text-sm">
                        <span className="min-w-0 flex-1 truncate">{p.name} <span className="text-xs text-muted-foreground">{p.itemCode}</span></span>
                        <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${p.name}`}
                          onClick={() => set('products', form.products.filter((other) => other.id !== p.id))}><X className="h-3.5 w-3.5" /></Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="b-from">Starts</Label>
              <Input id="b-from" type="datetime-local" value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-to">Ends</Label>
              <Input id="b-to" type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
            </div>
            <div className="col-span-2 flex items-center gap-2 text-sm">
              <Checkbox aria-label="Banner is on" checked={form.active} onCheckedChange={(on) => set('active', on)} />On
            </div>
            {error && <p className="col-span-2 text-sm text-destructive" role="alert">{error}</p>}
            <Button type="submit" className="col-span-2" disabled={saving}>{saving ? 'Saving…' : 'Save banner'}</Button>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!removing} onOpenChange={(on) => { if (!on) setRemoving(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove banner</AlertDialogTitle>
            <AlertDialogDescription>Remove “{removing?.title}”? Shoppers will no longer see it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
