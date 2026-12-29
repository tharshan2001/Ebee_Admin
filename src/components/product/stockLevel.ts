export type StockLevel = 'out' | 'low' | 'ok'

/** Nothing left is "out", never "low". The server's stock filters and counts use the same rule. */
export function stockLevel(inventory: { availableQuantity: number; isLowStock: boolean }): StockLevel {
  if (inventory.availableQuantity <= 0) return 'out'
  return inventory.isLowStock ? 'low' : 'ok'
}
