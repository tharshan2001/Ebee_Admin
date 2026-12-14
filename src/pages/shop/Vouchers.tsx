import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/lib/toast'
import { shopSettingsService, problemOf, type Voucher, type VoucherInput } from '@/services/shopSettingsService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK')}`
const when = (s: string | null) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null)
const blank = { code: '', discountType: 'FIXED', discountValue: '', minOrder: '', maxUses: '', startsAt: '', endsAt: '', active: true }
type Form = typeof blank

const formOf = (v: Voucher): Form => ({
  code: v.code, discountType: v.discountType, discountValue: String(v.discountValue),
  minOrder: v.minOrder ? String(v.minOrder) : '', maxUses: v.maxUses?.toString() ?? '',
  startsAt: v.startsAt?.slice(0, 16) ?? '', endsAt: v.endsAt?.slice(0, 16) ?? '', active: v.active,
})

export default function Vouchers() {
  const [list, setList] = useState<Voucher[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<string>()
  const [form, setForm] = useState<Form>(blank)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(() => shopSettingsService.vouchers()
    .then(setList)
    .catch((err) => toast.error(problemOf(err, 'Could not load the vouchers')))
    .finally(() => setLoading(false)), [])
  useEffect(() => { load() }, [load])

  const start = (voucher?: Voucher) => {
    setEditing(voucher?.id)
    setForm(voucher ? formOf(voucher) : blank)
    setError('')
    setOpen(true)
  }
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    const body: VoucherInput = {
      code: form.code.trim().toUpperCase(),
      discountType: form.discountType as VoucherInput['discountType'],
      discountValue: Number(form.discountValue),
      minOrder: form.minOrder ? Number(form.minOrder) : null,
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      startsAt: form.startsAt || null,
      endsAt: form.endsAt || null,
      active: form.active,
    }
    try {
      await shopSettingsService.saveVoucher(body, editing)
      toast.success(editing ? 'Voucher saved' : 'Voucher created')
      setOpen(false)
      await load()
    } catch (err) {
      setError(problemOf(err, 'Could not save the voucher'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => start()}><Plus className="h-3.5 w-3.5" />New voucher</Button>
      </div>
      <DataTable
        rows={list}
        getRowKey={(v) => v.id}
        loading={loading}
        empty={<p className="py-12 text-center text-sm text-muted-foreground">No vouchers yet.</p>}
        columns={[
          { id: 'code', header: 'Code', cell: (v) => <span className="font-medium">{v.code}</span> },
          { id: 'off', header: 'Money off', cell: (v) => (v.discountType === 'PERCENTAGE' ? `${v.discountValue}%` : money(v.discountValue)) },
          { id: 'min', header: 'Smallest order', cell: (v) => (v.minOrder ? money(v.minOrder) : 'Any') },
          { id: 'used', header: 'Used', cell: (v) => <span className="tabular-nums">{v.uses}{v.maxUses ? ` of ${v.maxUses}` : ''}</span> },
          { id: 'ends', header: 'Ends', cell: (v) => when(v.endsAt) ?? 'No end date' },
          { id: 'on', header: 'Status', cell: (v) => (v.active ? 'On' : 'Off') },
          { id: 'edit', header: '', width: 'w-[60px]', cell: (v) => (
            <Button size="icon-sm" variant="ghost" aria-label={`Edit ${v.code}`} onClick={() => start(v)}><Pencil className="h-3.5 w-3.5" /></Button>
          ) },
        ]}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit voucher' : 'New voucher'}</DialogTitle>
            <DialogDescription>The code comes off the goods, not the delivery fee.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="v-code">Code</Label>
              <Input id="v-code" required maxLength={30} pattern="[A-Za-z0-9]{3,30}" title="3 to 30 letters or numbers"
                value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-type">Kind</Label>
              <select id="v-type" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={form.discountType} onChange={(e) => set('discountType', e.target.value)}>
                <option value="FIXED">Amount (LKR)</option>
                <option value="PERCENTAGE">Percentage</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-value">{form.discountType === 'PERCENTAGE' ? 'Percent off' : 'LKR off'}</Label>
              <Input id="v-value" type="number" required min="0.01" step="any" max={form.discountType === 'PERCENTAGE' ? 100 : undefined}
                value={form.discountValue} onChange={(e) => set('discountValue', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-min">Smallest order (LKR)</Label>
              <Input id="v-min" type="number" min="0" step="any" value={form.minOrder} onChange={(e) => set('minOrder', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-uses">Times it can be used</Label>
              <Input id="v-uses" type="number" min="1" step="1" placeholder="No limit" value={form.maxUses} onChange={(e) => set('maxUses', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-from">Starts</Label>
              <Input id="v-from" type="datetime-local" value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-to">Ends</Label>
              <Input id="v-to" type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
            </div>
            <div className="col-span-2 flex items-center gap-2 text-sm">
              <Checkbox aria-label="Voucher is on" checked={form.active} onCheckedChange={(on) => set('active', on)} />On
            </div>
            {error && <p className="col-span-2 text-sm text-destructive" role="alert">{error}</p>}
            <Button type="submit" className="col-span-2" disabled={saving}>{saving ? 'Saving…' : 'Save voucher'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
