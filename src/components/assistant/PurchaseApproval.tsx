import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { assistantService, type PurchasePreview } from '@/services/assistantService'
import { errorMessage } from './errorMessage'

const money = (value: number) => `LKR ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

interface Props {
  preview: PurchasePreview
  onChange: (preview: PurchasePreview | null) => void
  onOpen: (route: string) => void
}

export default function PurchaseApproval({ preview, onChange, onOpen }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action: () => Promise<PurchasePreview>) => {
    setBusy(true)
    setError('')
    try {
      onChange(await action())
    } catch (err) {
      setError(errorMessage(err, "That didn't go through. Check Purchase orders before trying again."))
    } finally {
      setBusy(false)
    }
  }
  const approve = () => run(() => assistantService.approvePurchase(preview.id))
  const reject = () => run(async () => {
    await assistantService.rejectPurchase(preview.id)
    return { ...preview, status: 'REJECTED' }
  })

  const lines: [string, string][] = [
    ['Supplier', preview.supplierName],
    ['Product', preview.productName],
    ['Quantity', preview.quantity.toLocaleString('en-US', { maximumFractionDigits: 3 })],
    ['Unit price', money(preview.unitPrice)],
    ...(preview.tax > 0 ? [['VAT', money(preview.tax)] as [string, string]] : []),
    ['Total', money(preview.total)],
  ]

  return (
    <div className="space-y-2" data-testid="purchase-approval">
      <dl className="divide-y divide-border">
        {lines.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 py-1.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      {preview.status === 'PENDING' && (
        <>
          <p className="text-xs text-muted-foreground">Order only: nothing is received into stock or paid. Approve within 15 minutes.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={approve} disabled={busy}>{busy ? 'Working…' : 'Approve and create order'}</Button>
            <Button size="sm" variant="outline" onClick={reject} disabled={busy}>Reject</Button>
          </div>
        </>
      )}
      {preview.status === 'REJECTED' && <p className="text-sm text-muted-foreground">Rejected. Nothing was created.</p>}
      {preview.status === 'EXECUTED' && (
        <button type="button" onClick={() => onOpen(`/purchase-orders/${preview.purchaseOrderId}`)}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-emerald-700 hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-400">
          Created {preview.purchaseOrderNumber}. Open it <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      {error && (
        <div className="space-y-1">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => onChange(null)}>Start again</Button>
        </div>
      )}
    </div>
  )
}
