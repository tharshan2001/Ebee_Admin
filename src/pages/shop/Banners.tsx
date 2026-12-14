import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/lib/toast'
import { categoryService } from '@/services/categoryService'
import { shopSettingsService, problemOf, type Banner } from '@/services/shopSettingsService'

const blank = { title: '', link: '', sortOrder: '0', active: true, startsAt: '', endsAt: '' }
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
    } : blank)
    setImage(null)
    setError('')
    setOpen(true)
  }
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const saved = await shopSettingsService.saveBanner({
        title: form.title.trim(), link: form.link || null, sortOrder: Number(form.sortOrder) || 0, active: form.active,
        startsAt: form.startsAt || null, endsAt: form.endsAt || null,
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

  const remove = async (banner: Banner) => {
    if (!window.confirm(`Remove the banner “${banner.title}”?`)) return
    try {
      await shopSettingsService.removeBanner(banner.id)
      await load()
      toast.success('Banner removed')
    } catch (err) {
      toast.error(problemOf(err, 'Could not remove it'))
    }
  }

  const leadsTo = (link: string | null) => (!link ? 'Nowhere'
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
          { id: 'link', header: 'Tapping it opens', cell: (b) => leadsTo(b.link) },
          { id: 'order', header: 'Order', width: 'w-[80px]', cell: (b) => <span className="tabular-nums">{b.sortOrder}</span> },
          { id: 'on', header: 'Status', width: 'w-[80px]', cell: (b) => (b.active ? 'On' : 'Off') },
          { id: 'edit', header: '', width: 'w-[90px]', cell: (b) => (
            <div className="flex gap-1">
              <Button size="icon-sm" variant="ghost" aria-label={`Edit ${b.title}`} onClick={() => start(b)}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Remove ${b.title}`} onClick={() => remove(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          ) },
        ]}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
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
                value={form.link} onChange={(e) => set('link', e.target.value)}>
                <option value="">Nowhere</option>
                <option value="/?offers=true">Deals</option>
                {categories.map((c) => <option key={c} value={categoryLink(c)}>{c}</option>)}
                {form.link && form.link !== '/?offers=true' && !categories.some((c) => categoryLink(c) === form.link)
                  && <option value={form.link}>{form.link}</option>}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-order">Order</Label>
              <Input id="b-order" type="number" step="1" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
            </div>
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
    </div>
  )
}
