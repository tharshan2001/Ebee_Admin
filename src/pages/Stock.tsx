import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Boxes } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { ImportButton } from '@/components/import/ImportButton'
import { DownloadButtons } from '@/components/DownloadButtons'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'
import { locationService, type StockLocation } from '@/services/locationService'
import { productService, type InventoryResponse } from '@/services/productService'
import { pricingService, type Unit } from '@/services/pricingService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
type Row = InventoryResponse & { locationName?: string | null }

/** Stock on hand, one row per product and location. Opening stock is imported from here. */
export default function Stock() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [locationId, setLocationId] = useState('')
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  useEffect(() => { pricingService.listUnits().then(setUnits).catch(() => {}) }, [])
  // A product with no unit set is counted in pieces.
  const unitName = (id?: string | null) => (units.find(u => u.id === id) ?? units.find(u => u.name === 'Piece'))?.shortName ?? ''
  const query = useDebounced(search.trim())
  const { ref: tableRef, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await productService.searchStock({ search: query, locationId: locationId || undefined, page, size }) }),
    `${query}|${locationId}`, "Couldn't load stock")
  const shown: Row[] = result?.page.content ?? []
  const nothingYet = !loading && !query && !locationId && pager.total === 0

  useEffect(() => {
    let cancelled = false
    locationService.list().then(l => { if (!cancelled) setLocations(l.filter(x => x.active)) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Input placeholder="Search by name or item code" aria-label="Search stock" value={search}
          onChange={e => setSearch(e.target.value)} className="h-8 max-w-xs text-sm" />
        {locations.length > 1 && (
          <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" aria-label="Location"
            value={locationId} onChange={e => setLocationId(e.target.value)}>
            <option value="">All locations</option>
            {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        <DownloadButtons path="stock" className="ml-auto" />
        <ImportButton type="opening-stock" label="Import opening stock" className="h-8 gap-1.5" />
      </div>

      <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
        {nothingYet ? (
          <EmptyState icon={Boxes} title="No stock yet" description="Add products, then import the stock you already have." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead><TableHead>Location</TableHead>
                <TableHead className="text-right">On hand</TableHead><TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Available</TableHead><TableHead className="text-right">Average cost</TableHead>
                <TableHead className="text-right">Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map(r => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => navigate(`/products/${r.productId}`)}>
                  <TableCell className="text-sm">
                    {r.productName} <span className="text-xs text-muted-foreground">{r.productItemCode}</span>
                    {r.isLowStock && <Badge variant="warning" className="ml-2">Low</Badge>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.locationName ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.quantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span></TableCell>
                  <TableCell className="text-right tabular-nums">{r.reservedQuantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span></TableCell>
                  <TableCell className="text-right tabular-nums">{r.availableQuantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span></TableCell>
                  <TableCell className="text-right tabular-nums">{money(r.averageCost ?? 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money((r.averageCost ?? 0) * r.quantity)}</TableCell>
                </TableRow>
              ))}
              {shown.length === 0 && (
                <TableRow><TableCell colSpan={7} className="py-6 text-center text-xs text-muted-foreground">
                  {loading ? 'Loading…' : 'Nothing matches.'}
                </TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
        </div>
        <TablePager {...pager} />
      </div>
    </div>
  )
}
