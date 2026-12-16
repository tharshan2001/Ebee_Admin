import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Boxes, Columns3 } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { ImportButton } from '@/components/import/ImportButton'
import { DownloadButtons } from '@/components/DownloadButtons'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { DataTable } from '@/components/ui/data-table'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'
import { locationService, type StockLocation } from '@/services/locationService'
import { productService, type InventoryResponse } from '@/services/productService'
import { pricingService, type Unit } from '@/services/pricingService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
type Row = InventoryResponse & { locationName?: string | null }

/** Columns that can be hidden. Product is always shown. */
const COLUMN_OPTIONS = [
  { id: 'location', label: 'Location' },
  { id: 'on-hand', label: 'On hand' },
  { id: 'reserved', label: 'Reserved' },
  { id: 'available', label: 'Available' },
  { id: 'average-cost', label: 'Average cost' },
  { id: 'value', label: 'Value' },
]
const COLUMNS_STORAGE_KEY = 'ebee.stock.hiddenColumns'

function loadHiddenColumns(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(COLUMNS_STORAGE_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((k): k is string => COLUMN_OPTIONS.some(c => c.id === k)) : []
  } catch {
    return []
  }
}

/** Stock on hand, one row per product and location. Opening stock is imported from here. */
export default function Stock() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [locationId, setLocationId] = useState('')
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [hidden, setHidden] = useState<string[]>(loadHiddenColumns)
  const saveHidden = (next: string[]) => {
    setHidden(next)
    try { localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
  }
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
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Toggle columns"
            className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Columns3 className="size-3.5" aria-hidden="true" />
            Columns
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {COLUMN_OPTIONS.map(c => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={!hidden.includes(c.id)}
                  onCheckedChange={checked => saveHidden(checked === true ? hidden.filter(k => k !== c.id) : [...hidden, c.id])}
                >
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => saveHidden([])}>Show all</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <DownloadButtons path="stock" />
        <ImportButton type="opening-stock" label="Import opening stock" className="h-8 gap-1.5" />
      </div>

      <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
        {nothingYet ? (
          <EmptyState icon={Boxes} title="No stock yet" description="Add products, then import the stock you already have." />
        ) : (
          <DataTable
            rows={shown}
            loading={loading && shown.length === 0}
            frame={false}
            getRowKey={(r) => r.id}
            onRowClick={(r) => navigate(`/products/${r.productId}`)}
            empty={<p className="py-8 text-sm text-muted-foreground">Nothing matches.</p>}
            columns={[
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (r) => (
                  <>
                    {r.productName} <span className="text-xs text-muted-foreground">{r.productItemCode}</span>
                    {r.isLowStock && <Badge variant="warning" className="ml-2">Low</Badge>}
                  </>
                ) },
              { id: 'location', hidden: hidden.includes('location'), header: 'Location', className: 'text-sm text-muted-foreground',
                cell: (r) => r.locationName ?? '—' },
              { id: 'on-hand', hidden: hidden.includes('on-hand'), header: 'On hand', align: 'right', className: 'tabular-nums',
                cell: (r) => <>{r.quantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span></> },
              { id: 'reserved', hidden: hidden.includes('reserved'), header: 'Reserved', align: 'right', className: 'tabular-nums',
                cell: (r) => <>{r.reservedQuantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span></> },
              { id: 'available', hidden: hidden.includes('available'), header: 'Available', align: 'right', className: 'tabular-nums',
                cell: (r) => <>{r.availableQuantity} <span className="text-xs text-muted-foreground">{unitName(r.unitId)}</span></> },
              { id: 'average-cost', hidden: hidden.includes('average-cost'), header: 'Average cost', align: 'right', className: 'tabular-nums',
                cell: (r) => money(r.averageCost ?? 0) },
              { id: 'value', hidden: hidden.includes('value'), header: 'Value', align: 'right', className: 'tabular-nums',
                cell: (r) => money((r.averageCost ?? 0) * r.quantity) },
            ]}
          />
        )}
        </div>
        <TablePager {...pager} />
      </div>
    </div>
  )
}
