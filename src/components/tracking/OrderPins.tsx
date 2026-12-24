import { Check, MapPin, Package, X } from 'lucide-react';
import { MapMarker, MarkerContent, MarkerPopup } from '@/components/ui/map';
import type { OrderPlace } from '@/hooks/tracking/useOrderPlaces';
import { formatTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { TripOrderMarker } from '@/types';

const LOOK = {
  left: { icon: Package, className: 'border-brand-green-deep bg-card text-foreground', label: 'Still to deliver' },
  delivered: { icon: Check, className: 'border-card bg-emerald-600 text-white', label: 'Delivered' },
  failed: { icon: X, className: 'border-card bg-destructive text-white', label: 'Failed' },
};

function lookOf({ deliveryStatus }: TripOrderMarker) {
  if (deliveryStatus === 'DELIVERED') return LOOK.delivered;
  return deliveryStatus?.startsWith('FAILED') ? LOOK.failed : LOOK.left;
}

/** The trip's orders on the map. Not numbered: the driver picks the order on the road. */
export function OrderPins({ places }: { places: OrderPlace[] }) {
  return places.map(({ key, at, orders, town }) => {
    const { icon: Icon, className, label } = lookOf(orders[0]);
    return (
      <MapMarker key={key} longitude={at[0]} latitude={at[1]}>
        <MarkerContent className="font-sans">
          {town ? (
            <span className="flex h-7 items-center gap-1 whitespace-nowrap rounded-full border-2 border-dashed border-brand-warn bg-card px-2 text-xs font-semibold text-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />{town} · {orders.length}
            </span>
          ) : (
            <span role="img" aria-label={`${label}: ${orders[0].customerName}`}
              className={cn('flex size-8 items-center justify-center rounded-full border-2 shadow-md', className)}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
          )}
        </MarkerContent>
        <MarkerPopup offset={18} maxWidth="260px" className="border-0 p-0 font-sans shadow-none">
          {town && <p className="mb-1.5 text-xs font-medium text-brand-warn">Town only, no exact spot saved</p>}
          <ul className="space-y-2">
            {orders.map(order => (
              <li key={order.orderId} className="text-xs">
                <p className="text-sm font-semibold">{order.customerName}</p>
                <p>{order.formattedAddress}</p>
                <p>{order.customerPhone}</p>
                <p className="mt-0.5 font-medium">
                  {lookOf(order).label}{order.deliveryStatus === 'DELIVERED' && order.deliveredAt && ` ${formatTime(order.deliveredAt)}`}
                </p>
              </li>
            ))}
          </ul>
        </MarkerPopup>
      </MapMarker>
    );
  });
}
