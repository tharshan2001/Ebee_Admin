import type { TripOrderMarker } from '@/types';

const FAILED = ['FAILED', 'FAILED_PERMANENT'];
const town = (order: TripOrderMarker) => order.city || order.district || '';

/**
 * A trip's orders by how far they have got. The driver picks the order of the stops on the road, so
 * the ones left are only sorted by town; the delivered ones are in the order they were handed over.
 */
export function splitOrders(orders: TripOrderMarker[]) {
  const delivered = orders
    .filter(o => o.deliveryStatus === 'DELIVERED')
    .sort((a, b) => (a.deliveredAt ?? '').localeCompare(b.deliveredAt ?? ''));
  const failed = orders.filter(o => FAILED.includes(o.deliveryStatus ?? ''));
  const left = orders
    .filter(o => !delivered.includes(o) && !failed.includes(o))
    .sort((a, b) => town(a).localeCompare(town(b)) || (a.customerName ?? '').localeCompare(b.customerName ?? ''));
  return { left, delivered, failed };
}
