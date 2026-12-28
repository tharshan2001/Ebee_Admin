import type { OrderResponse, OrderStatus } from '@/services/orderService'

export interface IslandOrder {
  id: string
  number: string
  customer: string | null
  district: string | null
  status: OrderStatus
}

export interface OpenOrders {
  /** The open orders, and those that closed since they were loaded. */
  orders: IslandOrder[]
  delivered: number
}

/** The statuses that stand on the map. A failed delivery stays until someone deals with it. */
export const OPEN = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'FAILED'] as const satisfies readonly OrderStatus[]
export type OpenStatus = typeof OPEN[number]
export const isOpen = (status: string): status is OpenStatus => (OPEN as readonly string[]).includes(status)

/** How each status looks: a cell gets taller (in km of land) and darker with every step. */
export const LOOK = {
  PENDING: { label: 'Pending', tall: 5, tint: '#f7dfa6' },
  CONFIRMED: { label: 'Confirmed', tall: 9, tint: '#f2c25f' },
  PROCESSING: { label: 'Processing', tall: 13, tint: '#e8a12a' },
  SHIPPED: { label: 'Shipped', tall: 18, tint: '#c97a12' },
  DELIVERED: { label: 'Delivered', tall: 20, tint: '#12a071' },
  FAILED: { label: 'Failed', tall: 18, tint: '#c93a2b' },
} as const
export type Look = keyof typeof LOOK
export const LOOKS = Object.keys(LOOK) as Look[]

export const toIslandOrder = (o: OrderResponse): IslandOrder =>
  ({ id: o.id, number: o.orderNumber, customer: o.customerName, district: o.district, status: o.status })

/** The orders after one of them changed. The same object comes back when nothing did. */
export function withStatus(open: OpenOrders, id: string, status: OrderStatus): OpenOrders {
  const before = open.orders.find(o => o.id === id)
  if (!before || before.status === status) return open
  const delivered = open.delivered + Number(status === 'DELIVERED') - Number(before.status === 'DELIVERED')
  return { delivered, orders: open.orders.map(o => o === before ? { ...o, status } : o) }
}

const SAYS: Partial<Record<OrderStatus, string>> = {
  PENDING: 'is pending again', CONFIRMED: 'confirmed', PROCESSING: 'is being packed', SHIPPED: 'is on its way',
  DELIVERED: 'delivered', FAILED: 'could not be delivered', CANCELLED: 'cancelled', RETURNED: 'returned',
}

/** One line on what changed between two moments, or null when nothing did. */
export function whatChanged(before: IslandOrder[], after: IslandOrder[]): string | null {
  const old = new Map(before.map(o => [o.id, o.status]))
  const changed = after.filter(o => old.get(o.id) !== o.status && (old.has(o.id) || isOpen(o.status)))
  if (!changed.length) return null
  if (changed.length > 1) return `${changed.length} orders changed`
  const [o] = changed
  if (!old.has(o.id)) return ['New order ' + o.number, o.customer, o.district].filter(Boolean).join(', ')
  return [`${o.number} ${SAYS[o.status] ?? 'changed'}`, o.district].filter(Boolean).join(', ')
}

/** How many of these orders each district has, the most first. */
export function byDistrict(orders: IslandOrder[], picked: string): [string, number][] {
  const counts = new Map<string, number>()
  for (const o of orders) if (o.district && isOpen(o.status) && (!isOpen(picked) || picked === o.status)) counts.set(o.district, (counts.get(o.district) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
}
