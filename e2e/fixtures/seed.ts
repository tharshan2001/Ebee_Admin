import type { APIRequestContext } from '@playwright/test'
import { seedProduct } from './api'

let count = 0
/** Unique within a run, and short enough to stay readable in a table. */
export const tag = () => `${Date.now().toString(36)}${(count++).toString(36)}`

export function product(request: APIRequestContext, label: string, options: { price?: number; stock?: number } = {}) {
  const id = tag()
  return seedProduct(request, {
    name: `${label} ${id}`,
    itemCode: `${label.slice(0, 3).toUpperCase()}-${id}`,
    category: `${label} Category ${id}`,
    price: options.price ?? 1000,
    stock: options.stock,
  })
}
