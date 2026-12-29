import { isoDay } from '@/lib/date'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DataTable } from '@/components/ui/data-table'
import CostChangeDialog from '@/components/purchasing/CostChangeDialog'
import { findCostChanges, type CostChange } from '@/lib/costChange'
import { useDebounced } from '@/hooks/useDebounced'
import { toast } from '@/lib/toast'
import { locationService, type StockLocation } from '@/services/locationService'
import { productionService, type Needs, type Recipe } from '@/services/productionService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** A new production run: pick a recipe and batches, see what it takes and what it will cost, then save. */
export default function ProductionRunNew() {
  const navigate = useNavigate()
  const today = isoDay()
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [recipeId, setRecipeId] = useState('')
  const [batches, setBatches] = useState('1')
  const [locationId, setLocationId] = useState('')
  const [date, setDate] = useState(today)
  const [made, setMade] = useState('')
  const [extra, setExtra] = useState('')
  const [lot, setLot] = useState('')
  const [expiry, setExpiry] = useState('')
  const [notes, setNotes] = useState('')
  const [needs, setNeeds] = useState<Needs | null>(null)
  const [saving, setSaving] = useState(false)
  const [costChanges, setCostChanges] = useState<CostChange[] | null>(null)

  const batchesNum = useDebounced(batches)
  const recipe = recipes.find(r => r.id === recipeId)

  useEffect(() => {
    let cancelled = false
    productionService.recipes().then(r => { if (!cancelled) setRecipes(r.filter(x => x.active)) }).catch(() => {})
    locationService.list().then(l => { if (!cancelled) setLocations(l.filter(x => x.active)) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    const b = parseFloat(batchesNum)
    if (!recipeId || !(b > 0)) return
    productionService.needs(recipeId, b, locationId || undefined)
      .then(n => { if (!cancelled) setNeeds(n) })
      .catch(() => { if (!cancelled) setNeeds(null) })
    return () => { cancelled = true }
  }, [recipeId, batchesNum, locationId])

  const shown = recipeId && parseFloat(batchesNum) > 0 ? needs : null
  const anyShort = !!shown?.rows.some(r => r.isShort)
  const planned = shown?.plannedQuantity ?? 0
  const madeNum = made ? parseFloat(made) : planned
  const total = shown ? shown.totalCost + (extra ? parseFloat(extra) : 0) : 0

  /** Without {@link approved}, asks first when the run would change the product's cost price. */
  const save = async (approved?: Record<string, number>) => {
    if (!recipeId) { toast.error('Choose a recipe'); return }
    if (!(parseFloat(batches) > 0)) { toast.error('Enter how many batches'); return }
    if (anyShort) { toast.error('An ingredient is short. Add stock first.'); return }
    setSaving(true)
    try {
      if (!approved && recipe && madeNum > 0) {
        const changes = await findCostChanges([{ productId: recipe.finishedProductId, productName: recipe.finishedProductName, quantity: madeNum, unitPrice: total / madeNum }])
        if (changes.length > 0) { setCostChanges(changes); return }
      }
      const run = await productionService.createRun({
        recipeId, batches: parseFloat(batches), locationId: locationId || null, runDate: date || null,
        quantityMade: made ? parseFloat(made) : null, extraCost: extra ? parseFloat(extra) : null,
        lotNumber: lot.trim() || null, expiryDate: expiry || null, notes: notes.trim() || null,
        newCostPrice: recipe && approved?.[recipe.finishedProductId],
      })
      toast.success(`${run.summary.refNo} saved`)
      navigate('/production', { replace: true })
    } catch (err) {
      setCostChanges(null)
      toast.error(errorMessage(err, "Couldn't save the production run"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="grid grid-cols-4 gap-3">
          <div>
            <Label htmlFor="run-recipe" className="mb-1.5 block text-sm">Recipe</Label>
            <select id="run-recipe" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={recipeId} onChange={e => { setRecipeId(e.target.value); setNeeds(null) }}>
              <option value="">Choose a recipe…</option>
              {recipes.map(r => <option key={r.id} value={r.id}>{r.finishedProductName}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="run-batches" className="mb-1.5 block text-sm">Batches</Label>
            <Input id="run-batches" type="number" min="0" step="any" className="h-9 text-sm" value={batches} onChange={e => setBatches(e.target.value)} />
            {recipe && <p className="mt-1 text-xs text-muted-foreground">One batch makes {recipe.outputQuantity}. Planned: {planned}</p>}
          </div>
          <div>
            <Label htmlFor="run-location" className="mb-1.5 block text-sm">Location</Label>
            <select id="run-location" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={locationId} onChange={e => setLocationId(e.target.value)}>
              <option value="">Default location</option>
              {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="run-date" className="mb-1.5 block text-sm">Date</Label>
            <Input id="run-date" type="date" max={today} className="h-9 text-sm" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-3">
          <div>
            <Label htmlFor="run-made" className="mb-1.5 block text-sm">Quantity actually made</Label>
            <Input id="run-made" type="number" min="0" step="any" className="h-9 text-sm" placeholder={planned ? String(planned) : ''} value={made} onChange={e => setMade(e.target.value)} />
            {shown && madeNum < planned && <p className="mt-1 text-xs text-muted-foreground">{Math.round((planned - madeNum) * 1000) / 1000} lost or rejected.</p>}
          </div>
          <div>
            <Label htmlFor="run-extra" className="mb-1.5 block text-sm">Extra cost (LKR)</Label>
            <Input id="run-extra" type="number" min="0" step="any" className="h-9 text-sm" value={extra} onChange={e => setExtra(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="run-lot" className="mb-1.5 block text-sm">Lot number</Label>
            <Input id="run-lot" className="h-9 text-sm" maxLength={50} placeholder="Automatic" value={lot} onChange={e => setLot(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="run-expiry" className="mb-1.5 block text-sm">Expiry</Label>
            <Input id="run-expiry" type="date" className="h-9 text-sm" value={expiry} onChange={e => setExpiry(e.target.value)} />
            <p className="mt-1 text-xs text-muted-foreground">Empty uses the product's shelf life.</p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        {!shown ? (
          <p className="text-sm text-muted-foreground">Choose a recipe and batches to see what the run takes from stock.</p>
        ) : (
          <>
            <DataTable
            rows={shown.rows}
            getRowKey={(r) => r.productId}
            columns={[
              { id: 'takes-from-stock', header: 'Takes from stock', className: 'text-sm',
                cell: (r) => (
                  <>
                    {r.productName}
                  </>
                ) },
              { id: 'needed', header: 'Needed', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.needed}
                  </>
                ) },
              { id: 'in-stock', header: 'In stock', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.isShort ? <span className="text-destructive">{r.inStock}, short by {Math.round((r.needed - r.inStock) * 1000) / 1000}</span> : r.inStock}
                  </>
                ) },
              { id: 'cost-est', header: 'Cost (est.)', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {money(r.estimatedCost)}
                  </>
                ) },
            ]}
          />
            <div className="mt-3 grid max-w-sm grid-cols-2 gap-x-6 gap-y-1 text-sm">
              <span className="text-muted-foreground">Ingredients (est.)</span><span className="text-right tabular-nums">{money(shown.ingredientCost)}</span>
              <span className="text-muted-foreground">Labour and overhead</span><span className="text-right tabular-nums">{money(shown.labourCost)}</span>
              {extra && <><span className="text-muted-foreground">Extra cost</span><span className="text-right tabular-nums">{money(parseFloat(extra) || 0)}</span></>}
              <span className="font-medium">Total (est.)</span><span className="text-right font-medium tabular-nums">{money(total)}</span>
              <span className="text-muted-foreground">Cost per piece made</span><span className="text-right tabular-nums">{madeNum > 0 ? money(total / madeNum) : '-'}</span>
            </div>
          </>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <Label htmlFor="run-notes" className="mb-1.5 block text-sm">Notes (optional)</Label>
        <Textarea id="run-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} maxLength={2000} />
      </section>

      <div className="flex items-center justify-end gap-2">
        <p className="mr-auto text-xs text-muted-foreground">Saving takes the ingredients out (oldest first) and adds the finished goods as one batch at the real cost. If an ingredient is short, nothing is saved.</p>
        <Button variant="outline" onClick={() => navigate('/production')}>Cancel</Button>
        <Button onClick={() => void save()} disabled={saving || anyShort} data-testid="save-run">{saving ? 'Saving…' : 'Save production run'}</Button>
      </div>

      {costChanges && (
        <CostChangeDialog changes={costChanges} saving={saving} confirmLabel="Save production run"
          description="This run changes the average cost of your stock. The run is saved either way."
          onBack={() => setCostChanges(null)} onReceive={approved => void save(approved)} />
      )}
    </div>
  )
}
