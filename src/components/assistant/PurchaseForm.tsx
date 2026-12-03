import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { assistantService, type AssistantReply, type PurchasePreview } from '@/services/assistantService'
import { errorMessage } from './errorMessage'
import { findProducts, findSuppliers } from './purchaseSearch'
import SearchPick, { type Option } from './SearchPick'

interface Props {
  prefill: AssistantReply['prefill']
  onPrepared: (preview: PurchasePreview) => void
}

export default function PurchaseForm({ prefill, onPrepared }: Props) {
  const [supplier, setSupplier] = useState<Option | null>(null)
  const [product, setProduct] = useState<Option | null>(null)
  const [quantity, setQuantity] = useState(prefill?.quantity?.toString() ?? '')
  const [unitPrice, setUnitPrice] = useState(prefill?.unitPrice?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const complete = supplier && product && Number(quantity) > 0 && Number(unitPrice) > 0

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!complete || busy) return
    setBusy(true)
    setError('')
    try {
      onPrepared(await assistantService.preparePurchase({
        supplierId: supplier.id, productId: product.id, quantity: Number(quantity), unitPrice: Number(unitPrice),
      }))
    } catch (err) {
      setError(errorMessage(err, "Couldn't prepare it. Try again."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <SearchPick label="Supplier" chosen={supplier} search={findSuppliers} onChoose={setSupplier} />
      <SearchPick label="Product" chosen={product} search={findProducts} onChoose={setProduct} />
      <div className="grid grid-cols-2 gap-2">
        <Input type="number" min="0" step="any" aria-label="Quantity" placeholder="Quantity" value={quantity} onChange={e => setQuantity(e.target.value)} />
        <Input type="number" min="0" step="0.01" aria-label="Unit price (LKR)" placeholder="Unit price (LKR)" value={unitPrice} onChange={e => setUnitPrice(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="sm" disabled={!complete || busy}>{busy ? 'Checking…' : 'Preview order'}</Button>
    </form>
  )
}
