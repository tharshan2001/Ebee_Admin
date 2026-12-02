import { useCallback, useEffect, useState } from 'react'
import { BookOpen, Pencil, Trash2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DownloadButtons } from '@/components/DownloadButtons'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { useDebounced } from '@/hooks/useDebounced'
import { productService, type ProductResponse } from '@/services/productService'
import { productionService, type Recipe } from '@/services/productionService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

interface IngredientForm { product: { id: string; name: string; itemCode: string }; quantity: string; wastage: string }

/** Recipes: how each finished product is made. */
export default function Recipes() {
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null)
  const [finished, setFinished] = useState<{ id: string; name: string } | null>(null)
  const [output, setOutput] = useState('')
  const [labour, setLabour] = useState('')
  const [notes, setNotes] = useState('')
  const [active, setActive] = useState(true)
  const [ingredients, setIngredients] = useState<IngredientForm[]>([])
  const [search, setSearch] = useState('')
  const [pick, setPick] = useState<'finished' | 'ingredient'>('ingredient')
  const [results, setResults] = useState<ProductResponse[]>([])
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Recipe | null>(null)
  const query = useDebounced(search.trim())

  const load = useCallback(async () => {
    try { setRecipes(await productionService.recipes()) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load recipes")) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => {
    let cancelled = false
    productionService.recipes()
      .then(r => { if (!cancelled) setRecipes(r) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load recipes")) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!query) return
    productService.searchProductsAdvanced(query)
      .then(r => { if (!cancelled) setResults(r.slice(0, 8)) })
      .catch(() => { if (!cancelled) setResults([]) })
    return () => { cancelled = true }
  }, [query])
  const shown = query ? results : []

  const openNew = () => {
    setFinished(null); setOutput(''); setLabour(''); setNotes(''); setActive(true); setIngredients([]); setSearch(''); setPick('finished')
    setEditing('new')
  }
  const openEdit = (r: Recipe) => {
    setFinished({ id: r.finishedProductId, name: r.finishedProductName })
    setOutput(String(r.outputQuantity)); setLabour(r.extraCost ? String(r.extraCost) : ''); setNotes(r.notes ?? ''); setActive(r.active)
    setIngredients(r.ingredients.map(i => ({ product: { id: i.productId, name: i.productName, itemCode: i.productItemCode },
      quantity: String(i.quantity), wastage: i.wastagePercent ? String(i.wastagePercent) : '' })))
    setSearch(''); setPick('ingredient')
    setEditing(r)
  }

  const choose = (p: ProductResponse) => {
    if (pick === 'finished' && editing === 'new') { setFinished({ id: p.id, name: p.name }) }
    else if (ingredients.some(i => i.product.id === p.id)) { toast.error('Already an ingredient'); return }
    else setIngredients(prev => [...prev, { product: { id: p.id, name: p.name, itemCode: p.itemCode }, quantity: '', wastage: '' }])
    setSearch(''); setResults([])
  }

  const save = async () => {
    if (!finished) { toast.error('Choose the finished product'); return }
    if (!(parseFloat(output) > 0)) { toast.error('Enter how much one batch makes'); return }
    if (ingredients.length === 0 || ingredients.some(i => !(parseFloat(i.quantity) > 0))) { toast.error('Add ingredients, each with a quantity above 0'); return }
    const body = {
      outputQuantity: parseFloat(output), extraCost: labour ? parseFloat(labour) : null, notes: notes.trim() || null, active,
      ingredients: ingredients.map(i => ({ productId: i.product.id, quantity: parseFloat(i.quantity), wastagePercent: i.wastage ? parseFloat(i.wastage) : null })),
    }
    setSaving(true)
    try {
      if (editing === 'new') await productionService.createRecipe({ ...body, finishedProductId: finished.id })
      else if (editing) await productionService.updateRecipe(editing.id, body)
      toast.success('Recipe saved')
      setEditing(null)
      await load()
    } catch (err) { toast.error(errorMessage(err, "Couldn't save the recipe")) }
    finally { setSaving(false) }
  }

  const remove = async () => {
    if (!toDelete) return
    try {
      await productionService.deleteRecipe(toDelete.id)
      toast.success('Recipe removed')
      setToDelete(null)
      await load()
    } catch (err) { toast.error(errorMessage(err, "Couldn't remove the recipe")); setToDelete(null) }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <p className="text-sm text-muted-foreground">A recipe says what goes into one batch of a finished product. Production runs use it to take stock and cost the result.</p>
        <DownloadButtons path="recipes" className="ml-auto" />
        <Button className="ml-2 h-9" onClick={openNew} data-testid="new-recipe">New recipe</Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {!loading && recipes.length === 0 ? (
          <EmptyState icon={BookOpen} title="No recipes yet" description="Add one for each product you make." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Finished product</TableHead><TableHead className="text-right">One batch makes</TableHead>
                <TableHead className="text-right">Ingredients</TableHead><TableHead className="text-right">Cost per batch</TableHead>
                <TableHead className="text-right">Cost per piece</TableHead><TableHead>Status</TableHead><TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {recipes.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="text-sm font-medium">{r.finishedProductName} <span className="text-xs font-normal text-muted-foreground">{r.finishedProductItemCode}</span></TableCell>
                  <TableCell className="text-right tabular-nums">{r.outputQuantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.ingredients.length}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(r.costPerBatch)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(r.costPerUnit)}</TableCell>
                  <TableCell>{r.active ? <Badge variant="outline">Active</Badge> : <Badge variant="warning">Off</Badge>}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Edit ${r.finishedProductName}`} onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove ${r.finishedProductName}`} onClick={() => setToDelete(r)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null) }}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'New recipe' : `Recipe: ${finished?.name}`}</DialogTitle>
            <DialogDescription>Quantities are for one batch. Wastage is the share of an ingredient lost while making it.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="mb-1.5 block text-sm">Finished product</Label>
                {editing === 'new' && !finished
                  ? <p className="text-sm text-muted-foreground">Search below and pick it.</p>
                  : <p className="flex h-9 items-center text-sm font-medium">{finished?.name}{editing === 'new' && <button className="ml-2 text-xs text-primary hover:underline" onClick={() => { setFinished(null); setPick('finished') }}>change</button>}</p>}
              </div>
              <div>
                <Label htmlFor="rec-output" className="mb-1.5 block text-sm">One batch makes</Label>
                <Input id="rec-output" type="number" min="0" step="any" className="h-9 text-sm" value={output} onChange={e => setOutput(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="rec-labour" className="mb-1.5 block text-sm">Labour and overhead per batch (LKR)</Label>
                <Input id="rec-labour" type="number" min="0" step="any" className="h-9 text-sm" value={labour} onChange={e => setLabour(e.target.value)} />
              </div>
            </div>

            <div className="relative max-w-md">
              <Input aria-label={pick === 'finished' && editing === 'new' && !finished ? 'Find the finished product' : 'Add an ingredient'}
                placeholder={pick === 'finished' && editing === 'new' && !finished ? 'Search the finished product…' : 'Search an ingredient to add…'}
                className="h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
              {shown.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border bg-card shadow-md">
                  {shown.map(p => (
                    <button key={p.id} type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/50"
                      onClick={() => { choose(p); if (pick === 'finished') setPick('ingredient') }}>
                      <span className="flex-1">{p.name} <span className="text-xs text-muted-foreground">{p.itemCode}</span></span>
                      {p.notForSelling && <span className="text-xs text-muted-foreground">raw material</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {ingredients.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Ingredient</TableHead><TableHead>Per batch</TableHead><TableHead>Wastage %</TableHead><TableHead /></TableRow>
                </TableHeader>
                <TableBody>
                  {ingredients.map((i, idx) => (
                    <TableRow key={i.product.id}>
                      <TableCell className="text-sm">{i.product.name}</TableCell>
                      <TableCell><Input aria-label="Quantity per batch" type="number" min="0" step="any" className="h-8 w-28 text-sm" value={i.quantity}
                        onChange={e => setIngredients(prev => prev.map((x, j) => j === idx ? { ...x, quantity: e.target.value } : x))} /></TableCell>
                      <TableCell><Input aria-label="Wastage percent" type="number" min="0" max="99" step="any" className="h-8 w-24 text-sm" placeholder="0" value={i.wastage}
                        onChange={e => setIngredients(prev => prev.map((x, j) => j === idx ? { ...x, wastage: e.target.value } : x))} /></TableCell>
                      <TableCell className="text-right"><Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setIngredients(prev => prev.filter((_, j) => j !== idx))}>Remove</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            <div>
              <Label htmlFor="rec-notes" className="mb-1.5 block text-sm">Notes (optional)</Label>
              <Textarea id="rec-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} maxLength={2000} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Active (can be used in production runs)
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save recipe'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove the recipe for {toDelete?.finishedProductName}?</AlertDialogTitle>
            <AlertDialogDescription>A recipe that production runs have used is switched off instead, so those runs keep their history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Remove recipe</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
