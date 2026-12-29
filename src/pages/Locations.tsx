import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/toast'
import { Plus, Pencil, Warehouse, Store, Search } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'
import { locationService, type LocationStock, type LocationType, type StockLocation } from '@/services/locationService'
import { agentService, type AgentResponse } from '@/services/agentService'
import { productService, type ProductResponse } from '@/services/productService'

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
const selectClass = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm'

interface LocationForm { code: string; name: string; type: LocationType; district: string; address: string; active: boolean; makeDefault: boolean }
const EMPTY: LocationForm = { code: '', name: '', type: 'SHOP', district: '', address: '', active: true, makeDefault: false }

/** Stock locations, which agent ships from where, and a product's stock at each location (/api/locations). */
export default function Locations() {
  const [locations, setLocations] = useState<StockLocation[]>([])
  const { result: agentPage, loading: agentsLoading, reload: reloadAgents, pager: agentPager } = useServerPage(
    async (page, size) => ({ page: await agentService.getAllAgentsPaginated({ page, size, sort: 'createdAt,desc' }) }),
    '', "Couldn't load agents", undefined, 10)
  const [loading, setLoading] = useState(true)

  const [editing, setEditing] = useState<StockLocation | 'new' | null>(null)
  const [form, setForm] = useState<LocationForm>(EMPTY)
  const [saving, setSaving] = useState(false)

  const [productQuery, setProductQuery] = useState('')
  const [productResults, setProductResults] = useState<ProductResponse[]>([])
  const [stockProduct, setStockProduct] = useState<ProductResponse | null>(null)
  const [stock, setStock] = useState<LocationStock[] | null>(null)

  // First load: state is only set once the data arrives.
  useEffect(() => {
    let cancelled = false
    locationService.list()
      .then(ls => { if (!cancelled) setLocations(ls) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load locations")) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const active = useMemo(() => locations.filter(l => l.active), [locations])

  // ── locations ──────────────────────────────────────────────────
  const openEdit = (l: StockLocation | 'new') => {
    setForm(l === 'new' ? EMPTY : { code: l.code, name: l.name, type: l.type, district: l.district ?? '', address: l.address ?? '', active: l.active, makeDefault: false })
    setEditing(l)
  }
  const save = async () => {
    if (!form.code.trim() || !form.name.trim()) { toast.error('Give the location a code and a name'); return }
    setSaving(true)
    try {
      const body = {
        code: form.code.trim(), name: form.name.trim(), type: form.type,
        district: form.district.trim() || null, address: form.address.trim() || null,
        active: form.active, makeDefault: form.makeDefault || undefined,
      }
      if (editing === 'new') await locationService.create(body)
      else if (editing) await locationService.update(editing.id, body)
      setLocations(await locationService.list())
      toast.success('Location saved')
      setEditing(null)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the location"))
    } finally {
      setSaving(false)
    }
  }

  // ── agents' home locations ─────────────────────────────────────
  const setAgentHome = async (agent: AgentResponse, locationId: string) => {
    try {
      await locationService.setAgentHome(agent.id, locationId || null)
      const loc = locations.find(l => l.id === locationId)
      reloadAgents()
      toast.success(`${agent.fullName ?? agent.agentCode} now ships from ${loc?.name ?? 'the default location'}`)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the agent's location"))
    }
  }

  // ── stock per location ─────────────────────────────────────────
  const searchProducts = async () => {
    if (!productQuery.trim()) return
    try { setProductResults(await productService.searchProducts(productQuery.trim(), 8)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't search products")) }
  }
  const showStock = async (p: ProductResponse) => {
    setStockProduct(p)
    setProductResults([])
    setStock(null)
    try { setStock(await locationService.stockByLocation(p.id)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load stock")) }
  }

  return (
    <div className="space-y-5">
      {/* Locations */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle>Locations</CardTitle>
            <p className="text-xs text-muted-foreground">Where stock is kept. Orders ship from the agent's location, else the default.</p>
          </div>
          <Button size="sm" onClick={() => openEdit('new')} data-testid="new-location"><Plus className="h-3.5 w-3.5 mr-1" /> New location</Button>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div> : (
            <DataTable
            rows={locations.map((l) => {
          const Icon = l.type === 'WAREHOUSE' ? Warehouse : Store
          return { l, Icon }
        })}
            getRowKey={({ l }) => l.id}
            rowProps={() => ({ 'data-testid': 'location-row' })}
            rowClassName={({ l }) => cn(!l.active && 'opacity-50')}
            columns={[
              { id: 'code', header: 'Code', className: 'font-mono text-xs',
                cell: ({ l }) => (
                  <>
                    {l.code}
                  </>
                ) },
              { id: 'name', header: 'Name', className: 'font-medium',
                cell: ({ l, Icon }) => (
                  <>
                    <span className="inline-flex items-center gap-2"><Icon className="h-3.5 w-3.5 text-muted-foreground" />{l.name}</span>
                  </>
                ) },
              { id: 'type', header: 'Type', className: 'text-muted-foreground',
                cell: ({ l }) => (
                  <>
                    {l.type === 'WAREHOUSE' ? 'Warehouse' : 'Shop'}
                  </>
                ) },
              { id: 'district', header: 'District', className: 'text-muted-foreground',
                cell: ({ l }) => (
                  <>
                    {l.district ?? '—'}
                  </>
                ) },
              { id: 'c4', header: '',
                cell: ({ l }) => (
                  <>
                    {l.isDefault && <Badge variant="success">Default</Badge>}
                    {!l.active && <Badge variant="outline">Inactive</Badge>}
                  </>
                ) },
              { id: 'c5', header: '', width: 'w-[1%]',
                cell: ({ l }) => (
                  <>
                    <Button size="icon" variant="ghost" className="size-7" onClick={() => openEdit(l)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                  </>
                ) },
            ]}
          />
          )}
        </CardContent>
      </Card>

      {/* Stock per location */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Stock by location</CardTitle>
          <p className="text-xs text-muted-foreground">Find a product to see how much is at each location.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2 max-w-md">
            <Input value={productQuery} onChange={e => setProductQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') searchProducts() }}
              aria-label="Product name or item code" placeholder="Product name or item code" data-testid="stock-product-search" />
            <Button aria-label="Search" size="sm" variant="outline" onClick={searchProducts}><Search className="h-3.5 w-3.5" /></Button>
          </div>
          {productResults.length > 0 && (
            <div className="border border-border rounded-md divide-y divide-border max-w-md">
              {productResults.map(p => (
                <button key={p.id} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50" onClick={() => showStock(p)}>
                  {p.name} <span className="text-xs text-muted-foreground">{p.itemCode}</span>
                </button>
              ))}
            </div>
          )}
          {stockProduct && (
            stock === null ? <Skeleton className="h-16 w-full" /> : (
              <div>
                <p className="text-sm font-medium mb-1">{stockProduct.name} <span className="text-xs text-muted-foreground">{stockProduct.itemCode}</span></p>
                <DataTable
            rows={stock}
            getRowKey={(s) => s.id}
            rowProps={() => ({ 'data-testid': 'stock-row' })}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">No stock anywhere yet.</div>
            }
            columns={[
              { id: 'location', header: 'Location',
                cell: (s) => (
                  <>
                    {s.locationName}
                  </>
                ) },
              { id: 'on-hand', header: 'On hand', align: 'right', className: 'tabular-nums',
                cell: (s) => (
                  <>
                    {s.quantity}
                  </>
                ) },
              { id: 'reserved', header: 'Reserved', align: 'right', className: 'tabular-nums text-muted-foreground',
                cell: (s) => (
                  <>
                    {s.reservedQuantity}
                  </>
                ) },
              { id: 'available', header: 'Available', align: 'right', className: (s) => cn('text-right tabular-nums font-medium', s.isLowStock && 'text-destructive'),
                cell: (s) => (
                  <>
                    {s.availableQuantity}
                  </>
                ) },
            ]}
          />
              </div>
            )
          )}
        </CardContent>
      </Card>

      {/* Agents' home locations */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Agents' locations</CardTitle>
          <p className="text-xs text-muted-foreground">An agent's orders ship from their location unless the order picks another.</p>
        </CardHeader>
        <CardContent className="p-0">
          {loading || agentsLoading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div> : (
            <DataTable
            rows={agentPage?.page.content ?? []}
            getRowKey={(a) => a.id}
            rowProps={() => ({ 'data-testid': 'agent-location-row' })}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">No agents.</div>
            }
            columns={[
              { id: 'agent', header: 'Agent',
                cell: (a) => (
                  <>
                    {a.fullName ?? `${a.firstName} ${a.lastName}`}
                  </>
                ) },
              { id: 'code', header: 'Code', className: 'font-mono text-xs text-muted-foreground',
                cell: (a) => (
                  <>
                    {a.agentCode}
                  </>
                ) },
              { id: 'ships-from', header: 'Ships from', width: 'w-64',
                cell: (a) => (
                  <>
                    <select aria-label={`Ships from, for ${a.fullName ?? a.agentCode}`} className={selectClass} value={a.locationId ?? ''} onChange={e => setAgentHome(a, e.target.value)}>
                      <option value="">Default location</option>
                      {active.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </>
                ) },
            ]}
          />
          )}
          {agentPager.pages > 1 && <TablePager {...agentPager} />}
        </CardContent>
      </Card>

      {/* Create / edit */}
      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing === 'new' ? 'New location' : 'Edit location'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Code *</Label>
                <Input aria-label="Code" value={form.code} maxLength={20} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="JF" />
              </div>
              <div className="col-span-2">
                <Label className="text-xs text-muted-foreground mb-1 block">Name *</Label>
                <Input aria-label="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Jaffna shop" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Type</Label>
                <select aria-label="Type" className={selectClass} value={form.type} onChange={e => setForm({ ...form, type: e.target.value as LocationType })}>
                  <option value="SHOP">Shop</option>
                  <option value="WAREHOUSE">Warehouse</option>
                </select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">District</Label>
                <Input aria-label="District" value={form.district} onChange={e => setForm({ ...form, district: e.target.value })} placeholder="Optional" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Address</Label>
              <Input aria-label="Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Optional" />
            </div>
            {!(editing !== 'new' && editing?.isDefault) && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.makeDefault} onChange={e => setForm({ ...form, makeDefault: e.target.checked })} />
                Make this the default location
              </label>
            )}
            {editing !== 'new' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.active} disabled={editing?.isDefault} onChange={e => setForm({ ...form, active: e.target.checked })} />
                Active{editing?.isDefault ? ' (the default location stays active)' : ''}
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
