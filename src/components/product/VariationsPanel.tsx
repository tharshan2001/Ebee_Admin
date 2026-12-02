import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Variation</TableHead><TableHead>Item code</TableHead>
              <TableHead className="text-right">Price</TableHead><TableHead className="text-right">In stock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {variations.map(v => (
              <TableRow key={v.id} className="cursor-pointer" onClick={() => navigate(`/products/${v.id}`)}>
                <TableCell className="text-sm">{v.variationName}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{v.itemCode}</TableCell>
                <TableCell className="text-right tabular-nums">{money(v.price)}</TableCell>
                <TableCell className="text-right tabular-nums">{v.inventory?.quantity ?? 0}</TableCell>
              </TableRow>
            ))}
            {variations.length === 0 && (
              <TableRow><TableCell colSpan={4} className="text-sm text-muted-foreground">No variations yet. Add them from Edit.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
