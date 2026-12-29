import type { Kind } from './deck'

export const NAMES: Record<Kind, { one: string; lost: string }> = {
  failed: { one: 'Failed delivery', lost: 'Failed deliveries' },
  orders: { one: 'Order to confirm', lost: 'New orders' },
  driver: { one: 'Needs a driver', lost: 'Orders without a driver' },
  stock: { one: 'Low stock', lost: 'Low stock' },
}
