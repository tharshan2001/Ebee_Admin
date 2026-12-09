import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Boxes } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { ImportButton } from '@/components/import/ImportButton'
import { DownloadButtons } from '@/components/DownloadButtons'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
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
          <DataTable
            rows={shown}
            getRowKey={(r) => r.id}
            onRowClick={(r) => navigate(`/products/${r.productId}`)}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">{loading ? 'Loading…' : 'Nothing matches.'}</div>
            }
            columns={[
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (r) => (
                  <>
                    {r.productName} <span className="text-xs text-muted-foreground">{r.productItemCode}</span>
                    {r.isLowStock && <Badge variant="warning" className="ml-2">Low</Badge>}
                  </>
                ) },
              { id: 'location', header: 'Location', className: 'text-sm text-muted-foreground',
                cell: (r) => (
                  <>
                    {r.locationName ?? '—'}
                  </>
                ) },
              { id: 'on-hand', header: 'On hand', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.quantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span>
                  </>
                ) },
              { id: 'reserved', header: 'Reserved', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.reservedQuantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span>
                  </>
                ) },
              { id: 'available', header: 'Available', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.availableQuantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span>
                  </>
                ) },
              { id: 'average-cost', header: 'Average cost', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {money(r.averageCost ?? 0)}
                  </>
                ) },
              { id: 'value', header: 'Value', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {money((r.averageCost ?? 0) * r.quantity)}
                  </>
                ) },
            ]}
          />
        )}
        </div>
        <TablePager {...pager} />
      </div>
    </div>
  )
}
