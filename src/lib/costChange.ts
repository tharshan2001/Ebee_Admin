import { productService } from '@/services/productService'

/** Goods arriving on a purchase order. */
export interface ReceivedLine { productId: string; productName: string; quantity: number; unitPrice: number }

/** A product whose cost price this purchase would replace. */
export interface CostChange { productId: string; name: string; from: number; to: number; sellingPrice: number }

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export const marginPercent = (price: number, cost: number) => price > 0 ? ((price - cost) / price) * 100 : null

/**
 * The products that already have a cost price and whose average stock cost moves away from it once these goods
 * are in. Products without a cost price are left out: the backend fills theirs in.
 */
export async function findCostChanges(lines: ReceivedLine[]): Promise<CostChange[]> {
  const arriving = new Map<string, { name: string; quantity: number; value: number }>()
  for (const line of lines) {
    const had = arriving.get(line.productId) ?? { name: line.productName, quantity: 0, value: 0 }
    had.quantity += line.quantity
    had.value += line.quantity * line.unitPrice
    arriving.set(line.productId, had)
  }
  const products = await Promise.all([...arriving.keys()].map(id => productService.getProductById(id)))
  return products.flatMap(product => {
    const { name, quantity, value } = arriving.get(product.id)!
    const inStock = product.inventory?.quantity ?? 0
    const from = cents(product.costPrice ?? 0)
    const to = cents((inStock * (product.inventory?.averageCost ?? 0) + value) / (inStock + quantity))
    if (from <= 0 || to <= 0 || from === to) return []
    return [{ productId: product.id, name, from, to, sellingPrice: product.effectivePrice ?? product.price }]
  })
}
