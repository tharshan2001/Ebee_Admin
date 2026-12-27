import { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { Plus, Pencil, Search } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { pricingService, type PriceGroup, type ProductUnit, type Unit } from '@/services/pricingService'
import { productService, type ProductResponse } from '@/services/productService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** Customer price groups, a product's group prices, and the packs it is sold in (/api/pricing). */
export default function Pricing() {
  const [groups, setGroups] = useState<PriceGroup[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [editing, setEditing] = useState<PriceGroup | 'new' | null>(null)
  const [groupForm, setGroupForm] = useState({ name: '', description: '', active: true })

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductResponse[]>([])
  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [groupPrices, setGroupPrices] = useState<Record<string, string>>({})
  const [packs, setPacks] = useState<ProductUnit[]>([])
  const [newPack, setNewPack] = useState({ unitId: '', unitsPerPack: '', price: '' })
  const [newUnitName, setNewUnitName] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([pricingService.listGroups(), pricingService.listUnits()])
      .then(([g, u]) => { if (!cancelled) { setGroups(g); setUnits(u) } })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load pricing")) })
    return () => { cancelled = true }
  }, [])

  // ── groups ─────────────────────────────────────────────────────
  const saveGroup = async () => {
    if (!groupForm.name.trim()) { toast.error('Name the group'); return }
    try {
      const body = { name: groupForm.name.trim(), description: groupForm.description.trim() || null, active: groupForm.active }
      if (editing === 'new') await pricingService.createGroup(body)
      else if (editing) await pricingService.updateGroup(editing.id, body)
      setGroups(await pricingService.listGroups())
      setEditing(null)
      toast.success('Price group saved')
    } catch (err) { toast.error(errorMessage(err, "Couldn't save the group")) }
  }

  // ── product ────────────────────────────────────────────────────
  const search = async () => {
    if (!query.trim()) return
    try { setResults(await productService.searchProducts(query.trim(), 8)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't search products")) }
  }
  const pick = async (p: ProductResponse) => {
    // Shown once its saved prices are in, so they can't land on top of what is being typed
    setProduct(null); setResults([]); setQuery('')
    try {
      const [gp, pu] = await Promise.all([pricingService.groupPricesForProduct(p.id), pricingService.productUnits(p.id)])
      setGroupPrices(Object.fromEntries(gp.map(x => [x.priceGroupId, String(x.price)])))
      setPacks(pu)
      setProduct(p)
    } catch (err) { toast.error(errorMessage(err, "Couldn't load the product's prices")) }
  }
  const saveGroupPrice = async (g: PriceGroup) => {
    if (!product) return
    const v = groupPrices[g.id]?.trim()
    try {
      if (!v) await pricingService.removeGroupPrice(g.id, product.id)
      else await pricingService.setGroupPrice(g.id, product.id, parseFloat(v))
      toast.success(v ? `${g.name} price saved` : `${g.name} now pays the normal price`)
    } catch (err) { toast.error(errorMessage(err, "Couldn't save the group price")) }
  }
  const savePack = async (unitId: string, unitsPerPack: number, price: number | null, active: boolean) => {
    if (!product) return
    try {
      await pricingService.setProductUnit(product.id, unitId, { unitsPerPack, price, active })
      setPacks(await pricingService.productUnits(product.id))
      setNewPack({ unitId: '', unitsPerPack: '', price: '' })
      toast.success('Pack saved')
    } catch (err) { toast.error(errorMessage(err, "Couldn't save the pack")) }
  }
  const addUnit = async () => {
    if (!newUnitName.trim()) return
    try {
      const u = await pricingService.createUnit({ name: newUnitName.trim() })
      setUnits(prev => [...prev, u]); setNewUnitName('')
      setNewPack(p => ({ ...p, unitId: u.id }))
    } catch (err) { toast.error(errorMessage(err, "Couldn't add the unit")) }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle>Price groups</CardTitle>
            <p className="text-xs text-muted-foreground">e.g. Wholesale. Customers in a group get its prices; set a customer's group on their page.</p>
          </div>
          <Button size="sm" onClick={() => { setGroupForm({ name: '', description: '', active: true }); setEditing('new') }} data-testid="new-group"><Plus className="h-3.5 w-3.5 mr-1" /> New group</Button>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            rows={groups}
            getRowKey={(g) => g.id}
            rowProps={() => ({ 'data-testid': 'group-row' })}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">No price groups yet.</div>
            }
            frame={false}
            columns={[
              { id: 'name', header: 'Name', className: 'font-medium',
                cell: (g) => (
                  <>
                    {g.name}
                  </>
                ) },
              { id: 'description', header: 'Description', className: 'text-muted-foreground text-sm',
                cell: (g) => (
                  <>
                    {g.description ?? '—'}
                  </>
                ) },
              { id: 'c2', header: '',
                cell: (g) => (
                  <>
                    {!g.active && <Badge variant="outline">Inactive</Badge>}
                  </>
                ) },
              { id: 'c3', header: '', width: 'w-[1%]',
                cell: (g) => (
                  <>
                    <Button aria-label="Edit" size="icon" variant="ghost" className="size-7" onClick={() => { setGroupForm({ name: g.name, description: g.description ?? '', active: g.active }); setEditing(g) }}><Pencil className="h-3.5 w-3.5" /></Button>
                  </>
                ) },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Product prices and packs</CardTitle>
          <p className="text-xs text-muted-foreground">Pick a product to set its group prices (per unit) and the packs it is sold in.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2 max-w-md">
            <Input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') search() }} aria-label="Product name or item code" placeholder="Product name or item code" data-testid="pricing-product-search" />
            <Button aria-label="Search" size="sm" variant="outline" onClick={search}><Search className="h-3.5 w-3.5" /></Button>
          </div>
          {results.length > 0 && (
            <div className="border border-border rounded-md divide-y divide-border max-w-md">
              {results.map(p => <button key={p.id} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50" onClick={() => pick(p)}>{p.name} <span className="text-xs text-muted-foreground">{p.itemCode}</span></button>)}
            </div>
          )}
          {product && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="pricing-product">
              <div>
                <p className="text-sm font-medium mb-1">{product.name} · normal price {money(product.price)}</p>
                <Label className="text-xs text-muted-foreground">Group prices (per unit; empty = normal price)</Label>
                <div className="space-y-2 mt-1">
                  {groups.filter(g => g.active).map(g => (
                    <div key={g.id} className="flex items-center gap-2">
                      <span className="w-32 text-sm truncate">{g.name}</span>
                      <Input type="number" min="0" step="0.01" className="h-8 w-32" value={groupPrices[g.id] ?? ''} placeholder={String(product.price)}
                        onChange={e => setGroupPrices(prev => ({ ...prev, [g.id]: e.target.value }))} />
                      <Button size="sm" variant="outline" className="h-8" onClick={() => saveGroupPrice(g)}>Save</Button>
                    </div>
                  ))}
                  {groups.filter(g => g.active).length === 0 && <p className="text-xs text-muted-foreground">Create a price group first.</p>}
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Packs (quantity on an order then counts packs)</Label>
                <div className="space-y-2 mt-1">
                  {packs.map(p => (
                    <div key={p.id} className="flex items-center gap-2 text-sm">
                      <span className="flex-1">{p.label}{p.price != null ? ` · ${money(p.price)}` : ` · ${money(product.price * p.unitsPerPack)} (unit price × ${p.unitsPerPack})`}</span>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => savePack(p.unitId, p.unitsPerPack, p.price, !p.active)}>{p.active ? 'Stop selling' : 'Sell again'}</Button>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-end gap-2 pt-1">
                    <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={newPack.unitId} onChange={e => setNewPack({ ...newPack, unitId: e.target.value })}>
                      <option value="">Unit…</option>
                      {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                    <Input type="number" min="2" className="h-8 w-24" placeholder="Units in it" value={newPack.unitsPerPack} onChange={e => setNewPack({ ...newPack, unitsPerPack: e.target.value })} />
                    <Input type="number" min="0" step="0.01" className="h-8 w-32" placeholder="Pack price (opt.)" value={newPack.price} onChange={e => setNewPack({ ...newPack, price: e.target.value })} />
                    <Button size="sm" className="h-8" disabled={!newPack.unitId || !(parseInt(newPack.unitsPerPack) >= 2)}
                      onClick={() => savePack(newPack.unitId, parseInt(newPack.unitsPerPack), newPack.price ? parseFloat(newPack.price) : null, true)}>Add pack</Button>
                  </div>
                  <div className="flex gap-2">
                    <Input className="h-8 w-40" placeholder="New unit name" value={newUnitName} onChange={e => setNewUnitName(e.target.value)} />
                    <Button size="sm" variant="outline" className="h-8" onClick={addUnit}>Add unit</Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editing === 'new' ? 'New price group' : 'Edit price group'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs text-muted-foreground mb-1 block">Name</Label><Input aria-label="Name" value={groupForm.name} onChange={e => setGroupForm({ ...groupForm, name: e.target.value })} placeholder="Wholesale" /></div>
            <div><Label className="text-xs text-muted-foreground mb-1 block">Description</Label><Input aria-label="Description" value={groupForm.description} onChange={e => setGroupForm({ ...groupForm, description: e.target.value })} placeholder="Optional" /></div>
            {editing !== 'new' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={groupForm.active} onChange={e => setGroupForm({ ...groupForm, active: e.target.checked })} /> Active</label>}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={saveGroup}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
