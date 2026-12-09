import { useCallback, useEffect, useState } from 'react'
import { Pencil, Scale, Trash2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { pricingService, type Unit } from '@/services/pricingService'

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

type Form = { name: string; shortName: string; baseUnitId: string; multiplier: string; pack: boolean }
const blank: Form = { name: '', shortName: '', baseUnitId: '', multiplier: '', pack: false }

/** Units of measure: what a product's stock is counted in (piece, kg, litre…). */
export default function Units() {
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Unit | 'new' | null>(null)
  const [form, setForm] = useState<Form>(blank)
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Unit | null>(null)

  const load = useCallback(async () => {
    try { setUnits(await pricingService.listUnits()) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load units")) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const openNew = () => { setForm(blank); setEditing('new') }
  const openEdit = (u: Unit) => {
    setForm({ name: u.name, shortName: u.shortName, baseUnitId: u.baseUnitId ?? '', multiplier: u.baseUnitMultiplier != null ? String(u.baseUnitMultiplier) : '', pack: u.pack })
    setEditing(u)
  }

  const save = async () => {
    if (!form.name.trim()) { toast.error('Enter a unit name'); return }
    const hasBase = !!form.baseUnitId
    const multiplier = parseFloat(form.multiplier)
    if (hasBase && !(multiplier > 0)) { toast.error('Enter how much of the base unit this is'); return }
    const body = {
      name: form.name.trim(),
      shortName: form.shortName.trim() || undefined,
      baseUnitId: hasBase ? form.baseUnitId : null,
      baseUnitMultiplier: hasBase ? multiplier : null,
      pack: form.pack,
    }
    setSaving(true)
    try {
      if (editing === 'new') await pricingService.createUnit(body)
      else if (editing) await pricingService.updateUnit(editing.id, body)
      toast.success('Unit saved')
      setEditing(null)
      await load()
    } catch (err) { toast.error(errorMessage(err, "Couldn't save the unit")) }
    finally { setSaving(false) }
  }

  const remove = async () => {
    if (!toDelete) return
    try {
      await pricingService.deleteUnit(toDelete.id)
      toast.success('Unit deleted')
      setToDelete(null)
      await load()
    } catch (err) { toast.error(errorMessage(err, "Couldn't delete the unit")); setToDelete(null) }
  }

  const baseChoices = units.filter(u => !u.baseUnitId && (editing === 'new' || (editing && u.id !== editing.id)))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <p className="text-sm text-muted-foreground">Each product's stock is counted in one unit. A unit can be a multiple of another, such as 1 g = 0.001 kg.</p>
        <Button className="ml-auto h-9" onClick={openNew}>Add unit</Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {!loading && units.length === 0 ? (
          <EmptyState icon={Scale} title="No units yet" description="Add the units your products are counted in." />
        ) : (
          <DataTable
            rows={units}
            getRowKey={(u) => u.id}
            columns={[
              { id: 'name', header: 'Name', className: 'text-sm font-medium',
                cell: (u) => (
                  <>
                    {u.name}{u.pack && <span className="ml-2 rounded-md border border-border px-1.5 py-0.5 text-xs font-normal text-muted-foreground">Pack</span>}
                  </>
                ) },
              { id: 'short-name', header: 'Short name', className: 'text-sm text-muted-foreground',
                cell: (u) => (
                  <>
                    {u.shortName}
                  </>
                ) },
              { id: 'multiple-of', header: 'Multiple of', className: 'text-sm text-muted-foreground tabular-nums',
                cell: (u) => (
                  <>
                    {u.baseUnitId ? `1 ${u.shortName} = ${u.baseUnitMultiplier} ${units.find(b => b.id === u.baseUnitId)?.shortName ?? u.baseUnitName}` : '—'}
                  </>
                ) },
              { id: 'products', header: 'Products', align: 'right', className: 'tabular-nums',
                cell: (u) => (
                  <>
                    {u.productCount}
                  </>
                ) },
              { id: 'c4', header: '', width: 'w-24',
                cell: (u) => (
                  <>
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Edit ${u.name}`} onClick={() => openEdit(u)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Delete ${u.name}`} onClick={() => setToDelete(u)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </>
                ) },
            ]}
          />
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add unit' : 'Edit unit'}</DialogTitle>
            <DialogDescription>Packs such as Box of 12 are set per product under Pricing.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Label htmlFor="unit-name" className="mb-1.5 block text-sm">Name</Label>
                <Input id="unit-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Kilogram" />
              </div>
              <div>
                <Label htmlFor="unit-short" className="mb-1.5 block text-sm">Short name</Label>
                <Input id="unit-short" value={form.shortName} onChange={e => setForm({ ...form, shortName: e.target.value })} placeholder="kg" maxLength={20} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="unit-base" className="mb-1.5 block text-sm">Is a multiple of (optional)</Label>
                <select id="unit-base" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
                  value={form.baseUnitId} onChange={e => setForm({ ...form, baseUnitId: e.target.value, multiplier: e.target.value ? form.multiplier : '' })}>
                  <option value="">Not a multiple</option>
                  {baseChoices.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="unit-mult" className="mb-1.5 block text-sm">1 of this unit equals</Label>
                <Input id="unit-mult" type="number" min="0" step="any" disabled={!form.baseUnitId}
                  value={form.multiplier} onChange={e => setForm({ ...form, multiplier: e.target.value })} placeholder="0.001" />
              </div>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={form.pack} onChange={e => setForm({ ...form, pack: e.target.checked })} />
              <span>
                A pack name
                <span className="block text-xs text-muted-foreground">Box, Dozen, Carton: sold by the pack. Packs aren't offered as the unit stock is counted in.</span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save unit'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>A unit that products or packs use can't be deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Delete unit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
