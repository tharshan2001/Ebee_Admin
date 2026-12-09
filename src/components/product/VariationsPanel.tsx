import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import type { ProductResponse } from '@/services/productService'
import { variationService } from '@/services/variationService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** On a variable product: its variations with their stock. On a variation: a link back to its header. */
export function VariationsPanel({ product }: { product: ProductResponse }) {
  const navigate = useNavigate()
  const [variations, setVariations] = useState<ProductResponse[]>([])
  const isHeader = product.productType === 'VARIABLE'

  useEffect(() => {
    if (!isHeader) return
    let cancelled = false
    variationService.list(product.id).then(v => { if (!cancelled) setVariations(v) }).catch(() => {})
    return () => { cancelled = true }
  }, [isHeader, product.id])

  if (product.parentProductId) {
    return (
      <p className="text-sm text-muted-foreground">
        Variation <span className="text-foreground">{product.variationName}</span> of{' '}
        <button className="text-primary hover:underline" onClick={() => navigate(`/products/${product.parentProductId}`)}>its product</button>
      </p>
    )
  }
  if (!isHeader) return null

  const total = variations.reduce((sum, v) => sum + (v.inventory?.quantity ?? 0), 0)
  return (
    <Card className="border border-border">
      <CardContent className="p-0">
        <div className="px-4 py-3 border-b border-border flex items-center">
          <h3 className="text-sm font-semibold text-foreground">Variations ({variations.length})</h3>
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">{total} in stock in total</span>
        </div>
        <DataTable
            rows={variations}
            getRowKey={(v) => v.id}
            onRowClick={(v) => navigate(`/products/${v.id}`)}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">No variations yet. Add them from Edit.</div>
            }
            columns={[
              { id: 'variation', header: 'Variation', className: 'text-sm',
                cell: (v) => (
                  <>
                    {v.variationName}
                  </>
                ) },
              { id: 'item-code', header: 'Item code', className: 'text-sm text-muted-foreground',
                cell: (v) => (
                  <>
                    {v.itemCode}
                  </>
                ) },
              { id: 'price', header: 'Price', align: 'right', className: 'tabular-nums',
                cell: (v) => (
                  <>
                    {money(v.price)}
                  </>
                ) },
              { id: 'in-stock', header: 'In stock', align: 'right', className: 'tabular-nums',
                cell: (v) => (
                  <>
                    {v.inventory?.quantity ?? 0}
                  </>
                ) },
            ]}
          />
      </CardContent>
    </Card>
  )
}
