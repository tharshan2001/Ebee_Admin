import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Boxes } from 'lucide-react'
import { ImportButton } from '@/components/import/ImportButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toast } from '@/lib/toast'
import { productService, type InventoryResponse } from '@/services/productService'

const PAGE_SIZE = 20
const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
type Row = InventoryResponse & { locationName?: string | null }

/** Stock on hand, one row per product and location. Opening stock is imported from here. */
export default function Stock() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [page, setPage] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    productService.getAllInventories()
      .then(list => { if (!cancelled) setRows([...list].sort((a, b) => a.productName.localeCompare(b.productName))) })
      .catch(err => {
        if (cancelled) return
        setRows([])
        toast.error(err.response?.data?.message || "Couldn't load stock")
      })
    return () => { cancelled = true }
  }, [reloadKey])

  const reload = useCallback(() => setReloadKey(k => k + 1), [])

  const locations = [...new Set((rows ?? []).map(r => r.locationName).filter((n): n is string => !!n))].sort()
  const q = search.trim().toLowerCase()
  const matching = (rows ?? []).filter(r =>
    (!location || r.locationName === location) &&
    (!q || r.productName.toLowerCase().includes(q) || r.productItemCode.toLowerCase().includes(q)))
  const pages = Math.max(Math.ceil(matching.length / PAGE_SIZE), 1)
  const current = Math.min(page, pages - 1)
  const shown = matching.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Input placeholder="Search by name or item code" aria-label="Search stock" value={search}
          onChange={e => { setSearch(e.target.value); setPage(0) }} className="h-8 max-w-xs text-sm" />
        {locations.length > 1 && (
          <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" aria-label="Location"
            value={location} onChange={e => { setLocation(e.target.value); setPage(0) }}>
            <option value="">All locations</option>
            {locations.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        )}
        <ImportButton types={['opening-stock']} title="Import opening stock" label="Import opening stock"
          onImported={reload} className="ml-auto h-8 gap-1.5" />
      </div>

      <div className="rounded-xl border border-border bg-card">
        {rows?.length === 0 ? (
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
                  <TableCell className="text-right tabular-nums">{r.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.reservedQuantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.availableQuantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(r.averageCost ?? 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money((r.averageCost ?? 0) * r.quantity)}</TableCell>
                </TableRow>
              ))}
              {shown.length === 0 && (
                <TableRow><TableCell colSpan={7} className="py-6 text-center text-xs text-muted-foreground">
                  {rows === null ? 'Loading…' : 'Nothing matches.'}
                </TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {current + 1} of {pages}</span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>Prev</Button>
            <Button variant="outline" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  )
}
