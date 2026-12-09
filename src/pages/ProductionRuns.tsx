import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Factory } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DownloadButtons } from '@/components/DownloadButtons'
import { useServerPage } from '@/hooks/useServerPage'
import { toast } from '@/lib/toast'
import { productionService, type Recipe, type RunDetail, type RunSummary } from '@/services/productionService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dateFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
const showDate = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00`))

/** Production runs: what was made, from what, at what cost. Runs are never edited. */
export default function ProductionRuns() {
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [recipeId, setRecipeId] = useState('')
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [open, setOpen] = useState<RunDetail | null>(null)

  const { ref: tableRef, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await productionService.runs({ from: from || undefined, to: to || undefined, recipeId: recipeId || undefined, page, size }) }),
    `${from}|${to}|${recipeId}`, "Couldn't load production runs")
  const rows: RunSummary[] = result?.page.content ?? []
  const nothingYet = !loading && !from && !to && !recipeId && pager.total === 0

  useEffect(() => {
    let cancelled = false
    productionService.recipes().then(r => { if (!cancelled) setRecipes(r) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const view = async (id: string) => {
    try { setOpen(await productionService.run(id)) }
    catch { toast.error("Couldn't open the run") }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" aria-label="From date" className="h-8 w-40 text-sm" value={from} onChange={e => setFrom(e.target.value)} />
        <Input type="date" aria-label="To date" className="h-8 w-40 text-sm" value={to} onChange={e => setTo(e.target.value)} />
        <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" aria-label="Recipe" value={recipeId} onChange={e => setRecipeId(e.target.value)}>
          <option value="">All recipes</option>
          {recipes.map(r => <option key={r.id} value={r.id}>{r.finishedProductName}</option>)}
        </select>
        <DownloadButtons path="production-runs" params={{ from, to, recipeId }} className="ml-auto" />
        <Button variant="outline" className="h-8" onClick={() => navigate('/production/recipes')}>Recipes</Button>
        <Button className="h-8" onClick={() => navigate('/production/new')} data-testid="new-run">New production run</Button>
      </div>

      <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
          {nothingYet ? (
            <EmptyState icon={Factory} title="No production yet" description="Add a recipe, then record what you make." />
          ) : (
            <DataTable
            rows={rows}
            getRowKey={(r) => r.id}
            onRowClick={(r) => view(r.id)}
            columns={[
              { id: 'date', header: 'Date', className: 'text-sm',
                cell: (r) => (
                  <>
                    {showDate(r.runDate)}
                  </>
                ) },
              { id: 'ref-no', header: 'Ref no', className: 'text-sm font-medium',
                cell: (r) => (
                  <>
                    {r.refNo}
                  </>
                ) },
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (r) => (
                  <>
                    {r.finishedProductName}
                  </>
                ) },
              { id: 'location', header: 'Location', className: 'text-sm text-muted-foreground',
                cell: (r) => (
                  <>
                    {r.locationName}
                  </>
                ) },
              { id: 'made', header: 'Made', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.quantityMade}
                  </>
                ) },
              { id: 'lost', header: 'Lost', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.quantityLost > 0 ? r.quantityLost : '-'}
                  </>
                ) },
              { id: 'total-cost', header: 'Total cost', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {money(r.totalCost)}
                  </>
                ) },
              { id: 'cost-per-piece', header: 'Cost per piece', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {money(r.unitCost)}
                  </>
                ) },
              { id: 'lot', header: 'Lot', className: 'text-sm text-muted-foreground',
                cell: (r) => (
                  <>
                    {r.lotNumber ?? '-'}
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </div>

      <Dialog open={!!open} onOpenChange={o => { if (!o) setOpen(null) }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{open?.summary.refNo} · {open && showDate(open.summary.runDate)}</DialogTitle>
            <DialogDescription>
              {open?.summary.finishedProductName} · {open?.summary.batches} batches · {open?.summary.quantityMade} made{open && open.summary.quantityLost > 0 ? `, ${open.summary.quantityLost} lost` : ''} · {open?.summary.locationName}
            </DialogDescription>
          </DialogHeader>
          <DataTable
            rows={open?.ingredients ?? []}
            getRowKey={(i) => i.productId}
            columns={[
              { id: 'used', header: 'Used', className: 'text-sm',
                cell: (i) => (
                  <>
                    {i.productName} <span className="text-xs text-muted-foreground">{i.productItemCode}</span>
                  </>
                ) },
              { id: 'quantity', header: 'Quantity', align: 'right', className: 'tabular-nums',
                cell: (i) => (
                  <>
                    {i.quantityUsed}
                  </>
                ) },
              { id: 'cost', header: 'Cost', align: 'right', className: 'tabular-nums',
                cell: (i) => (
                  <>
                    {money(i.cost)}
                  </>
                ) },
            ]}
          />
          {open && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
              <span className="text-muted-foreground">Ingredients</span><span className="text-right tabular-nums">{money(open.ingredientCost)}</span>
              <span className="text-muted-foreground">Labour and overhead</span><span className="text-right tabular-nums">{money(open.labourCost)}</span>
              <span className="text-muted-foreground">Extra cost</span><span className="text-right tabular-nums">{money(open.extraCost)}</span>
              <span className="font-medium">Total</span><span className="text-right font-medium tabular-nums">{money(open.summary.totalCost)}</span>
              <span className="text-muted-foreground">Cost per piece</span><span className="text-right tabular-nums">{money(open.summary.unitCost)}</span>
              <span className="text-muted-foreground">Lot / expiry</span>
              <span className="text-right">{open.summary.lotNumber ?? '-'}{open.summary.expiryDate ? ` · ${showDate(open.summary.expiryDate)}` : ''}</span>
              {open.notes && <><span className="text-muted-foreground">Notes</span><span className="text-right">{open.notes}</span></>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
