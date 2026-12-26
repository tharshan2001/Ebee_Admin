import type { OrderResponse } from '@/services/orderService'

/** Where the goods are, which is what the scene shows. Null once the order has left the path. */
export type Moment = 'new' | 'confirmed' | 'packing' | 'waiting' | 'driving' | 'failed' | 'delivered'

/** A driver is named as soon as the order is on a planned trip, but the truck leaves when that trip starts. */
const ON_THE_ROAD = ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT']

export function momentOf(order: Pick<OrderResponse, 'status' | 'deliveryStatus'>): Moment | null {
  switch (order.status) {
    case 'PENDING': return 'new'
    case 'CONFIRMED': return 'confirmed'
    case 'PROCESSING': return 'packing'
    case 'SHIPPED':
      if (order.deliveryStatus === 'FAILED') return 'failed'
      return ON_THE_ROAD.includes(order.deliveryStatus ?? '') ? 'driving' : 'waiting'
    case 'DELIVERED': return 'delivered'
    default: return null
  }
}
