import { useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { marginPercent, type CostChange } from '@/lib/costChange'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

interface Props {
  changes: CostChange[]
  saving: boolean
  onBack: () => void
  /** The new cost price of each product it was approved for, by product id. */
  onReceive: (approved: Record<string, number>) => void
  description?: string
  confirmLabel?: string
}

/** Asks, before a purchase is received or a production run is saved, which products should take the new cost. */
export default function CostChangeDialog({ changes, saving, onBack, onReceive, confirmLabel = 'Receive stock',
  description = 'This purchase changes the average cost of your stock. The stock is received either way.' }: Props) {
  const [update, setUpdate] = useState<Record<string, boolean>>({})
  const undecided = changes.some(c => update[c.productId] === undefined)
  const chooseAll = (value: boolean) => setUpdate(Object.fromEntries(changes.map(c => [c.productId, value])))

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onBack() }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Update the cost price?</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {changes.length > 1 && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => chooseAll(true)}>Update all</Button>
            <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => chooseAll(false)}>Keep all</Button>
          </div>
        )}
        <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {changes.map(change => {
            const before = marginPercent(change.sellingPrice, change.from)
            const after = marginPercent(change.sellingPrice, change.to)
            return (
              <li key={change.productId} className="flex items-center gap-3 px-3 py-3" data-testid={`cost-change-${change.productId}`}>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-medium" title={change.name}>{change.name}</p>
                  <p className="flex items-center gap-1.5 text-sm tabular-nums">
                    <span className="text-muted-foreground">{money(change.from)}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-label="to" />
                    <span className="font-medium">{money(change.to)}</span>
                  </p>
                  {before !== null && after !== null && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Margin {before.toFixed(1)}% to <span className={after < 0 ? 'text-destructive' : undefined}>{after.toFixed(1)}%</span>
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1.5" role="group" aria-label={`Cost price of ${change.name}`}>
                  {([[false, 'Keep current'], [true, 'Update cost price']] as const).map(([value, label]) => (
                    <Button key={label} type="button" size="sm" className="h-8 text-xs" aria-pressed={update[change.productId] === value}
                      variant={update[change.productId] === value ? 'default' : 'outline'}
                      onClick={() => setUpdate(had => ({ ...had, [change.productId]: value }))}>
                      {label}
                    </Button>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onBack} disabled={saving}>Back</Button>
          <Button type="button" disabled={undecided || saving}
            onClick={() => onReceive(Object.fromEntries(changes.filter(c => update[c.productId]).map(c => [c.productId, c.to])))}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
