import type { OrderItemRequest, OrderPreview } from '@/services/orderService'
import type { ProductResponse } from '@/services/productService'
import type { OrderLine } from './orderFormTypes'

export type PricedLine = OrderPreview['lines'][number]

export const amount = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (n: number) => `LKR ${amount(n)}`
export const cents = (n: number) => Math.round(n * 100) / 100

/** "10%" or "LKR 500". */
export function offText(type: string | null | undefined, value: number): string {
  return type === 'PERCENTAGE' ? `${value}%` : `LKR ${value.toLocaleString('en-US')}`
}

/** The product's own discount runs only between its dates; the server's price shows whether it is on. */
export function ownDiscount(product: ProductResponse | undefined): string | undefined {
  if (!product?.discountType || !product.discountValue) return undefined
  if (product.effectivePrice == null || product.effectivePrice >= product.price) return undefined
  return offText(product.discountType, product.discountValue)
}

export interface DiscountLimit { type: 'PERCENTAGE' | 'FIXED'; max: number }

/** The most an admin may take off a line, or why nothing can be. The server applies the same rules. */
export function extraDiscountLimit(line: OrderLine): DiscountLimit | string {
  const p = line.product
  if (!p?.maxDiscountType || !p.maxDiscountValue) return 'No discount limit set for this product'
  if (ownDiscount(p) && p.discountType !== p.maxDiscountType) {
    return 'No extra discount: its limit and its own discount are of different kinds (% and LKR)'
  }
  const pack = line.units?.find(u => u.id === line.unitId)
  // A fixed limit is per unit, so a pack of 12 may have 12 times as much off.
  return p.maxDiscountType === 'FIXED'
    ? { type: 'FIXED', max: p.maxDiscountValue * (pack?.unitsPerPack ?? 1) }
    : { type: 'PERCENTAGE', max: p.maxDiscountValue }
}

/** An extra discount above its limit, for example after changing from a pack to single units. */
export function overLimit(line: OrderLine): boolean {
  if (!line.extraDiscount) return false
  const limit = extraDiscountLimit(line)
  return typeof limit === 'string' || line.extraDiscount > limit.max
}

export function toItem(line: OrderLine): OrderItemRequest {
  if (line.type === 'combo') {
    // One line per combo (not per component); the server expands it for stock and price.
    return {
      comboId: line.combo!.id,
      quantity: line.quantity,
      ...(line.applyFreeProductAsDiscount ? { applyFreeProductAsDiscount: true } : {}),
    }
  }
  return {
    productItemCode: line.product!.itemCode,
    quantity: line.quantity,
    ...(line.unitId ? { unitId: line.unitId } : {}),
    ...(line.extraDiscount
      ? { discountType: line.product!.maxDiscountType as 'PERCENTAGE' | 'FIXED', discountValue: line.extraDiscount }
      : {}),
  }
}

/** What each kind of discount takes off a line. */
export function lineDiscounts(line: OrderLine, row: PricedLine | undefined): { list: number; own: number; extra: number } {
  if (!row) return { list: 0, own: 0, extra: 0 }
  const list = cents(row.listUnitPrice * line.quantity)
  const afterOwn = cents(row.productUnitPrice * line.quantity)
  return { list, own: cents(list - afterOwn), extra: cents(afterOwn - row.subtotal) }
}

export function errorMessage(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
}
