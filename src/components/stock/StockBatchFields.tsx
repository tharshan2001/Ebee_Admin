import { useEffect, useState } from 'react'
import { isoDay } from '@/lib/date'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { locationService, type StockLocation } from '@/services/locationService'
import type { StockBatch } from './stockBatch'

interface Props {
  value: StockBatch
  onChange: (value: StockBatch) => void
  /** Stock coming in: ask for its cost and, for products that track expiry, the batch. */
  incoming: boolean
  tracksExpiry: boolean
}

export function StockBatchFields({ value, onChange, incoming, tracksExpiry }: Props) {
  const [locations, setLocations] = useState<StockLocation[]>([])

  useEffect(() => {
    let cancelled = false
    locationService.list().then(l => { if (!cancelled) setLocations(l.filter(x => x.active)) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const set = (patch: Partial<StockBatch>) => onChange({ ...value, ...patch })
  if (!incoming && locations.length < 2) return null

  return (
    <div className="grid grid-cols-2 gap-2">
      {locations.length > 1 && (
        <div className="space-y-1.5">
          <Label htmlFor="adjust-location" className="text-sm text-foreground">Location</Label>
          <select id="adjust-location" className="h-8 w-full rounded-md border border-border bg-background px-2 text-sm"
            value={value.locationId} onChange={e => set({ locationId: e.target.value })}>
            <option value="">Default location</option>
            {locations.filter(l => !l.isDefault).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
      )}
      {incoming && (
        <div className="space-y-1.5">
          <Label htmlFor="adjust-cost" className="text-sm text-foreground">Unit cost (LKR)</Label>
          <Input id="adjust-cost" type="number" min="0" step="0.01" placeholder="Current average" value={value.unitCost}
            onChange={e => set({ unitCost: e.target.value })} className="h-8 text-sm" />
        </div>
      )}
      {incoming && tracksExpiry && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="adjust-expiry" className="text-sm text-foreground">Expiry date <span className="text-destructive">*</span></Label>
            <Input id="adjust-expiry" type="date" value={value.expiryDate}
              onChange={e => set({ expiryDate: e.target.value })} className="h-8 text-sm" />
            {value.expiryDate && value.expiryDate < isoDay() && <p className="text-xs text-destructive" role="alert">Already expired</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adjust-lot" className="text-sm text-foreground">Lot number</Label>
            <Input id="adjust-lot" maxLength={50} value={value.lotNumber}
              onChange={e => set({ lotNumber: e.target.value })} className="h-8 text-sm" />
          </div>
        </>
      )}
    </div>
  )
}
