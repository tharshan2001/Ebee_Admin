import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { OrderPlace } from '@/hooks/tracking/useOrderPlaces';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import { formatTime } from '@/lib/date';
import { seenAgo } from '@/lib/tracking';
import { splitOrders } from '@/lib/tripOrders';
import { cn } from '@/lib/utils';
import type { TripResponse } from '@/services/tripService';
import type { TripOrderMarker } from '@/types';

interface Props {
  driver: TrackedDriver;
  trip: TripResponse | null;
  orders: TripOrderMarker[] | null;
  /** Where the orders are marked on the map. */
  places: OrderPlace[];
  now: number;
  onShow: (orderId: string) => void;
}

function movement(driver: TrackedDriver, now: number): string {
  if (driver.stale) return `Last seen ${seenAgo(driver.seenAt, now)}`;
  if (driver.speed === null) return 'Seen now';
  return driver.speed > 0.5 ? `Moving, ${(driver.speed * 3.6).toFixed(0)} km/h` : 'Stopped';
}

function OrderList({ title, orders, places, onShow }: { title: string; orders: TripOrderMarker[] } & Pick<Props, 'places' | 'onShow'>) {
  return (
    <>
      <h2 className="sticky top-0 border-b border-border bg-muted px-4 py-2 text-xs font-semibold">{title}</h2>
      <ul>
        {orders.map(order => {
          const place = places.find(p => p.orders.includes(order));
          return (
          <li key={order.orderId} className="border-b border-border">
            <button type="button" disabled={!place} onClick={() => onShow(order.orderId)} title={place ? 'Show on the map' : undefined}
              className="flex w-full justify-between gap-2 px-4 py-2.5 text-left text-sm enabled:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <span className="min-w-0">
              <span className="block truncate">{order.customerName}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {order.city || order.district}{place?.town ? ', town only' : !place && ', not on the map'}
              </span>
            </span>
            {order.deliveryStatus === 'DELIVERED' && order.deliveredAt && (
              <span className="shrink-0 text-xs leading-5 tabular-nums text-muted-foreground">{formatTime(order.deliveredAt)}</span>
            )}
            </button>
          </li>
          );
        })}
      </ul>
    </>
  );
}

/** Where the picked driver is up to. Money and trip actions are on the trip's own page. */
export function DriverCard({ driver, trip, orders, places, now, onShow }: Props) {
  const { left, delivered, failed } = splitOrders(orders ?? []);
  const total = orders?.length ?? 0;

  return (
    <section className="absolute bottom-3 left-3 top-3 z-10 flex w-64 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="border-b border-border p-4">
        <p className="text-base font-semibold">{driver.driverName}</p>
        {trip && <p className="text-sm text-muted-foreground">{trip.name}</p>}
        {total > 0 && (
          <>
            <p className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tabular-nums">{left.length}</span>
              <span className="text-sm text-muted-foreground">of {total} still to deliver</span>
            </p>
            <div className="mb-1 mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span className="bg-brand-green" style={{ width: `${(delivered.length / total) * 100}%` }} />
              <span className="bg-destructive" style={{ width: `${(failed.length / total) * 100}%` }} />
            </div>
            {failed.length > 0 && <p className="text-xs text-destructive">{failed.length} failed</p>}
          </>
        )}
        <p className={cn('mt-1 text-sm', driver.stale ? 'text-brand-warn' : 'text-muted-foreground')}>{movement(driver, now)}</p>
        {trip && (
          <Button variant="outline" size="sm" className="mt-3 w-full" nativeButton={false} render={<Link to={`/trips/${trip.id}`} />}>Open trip</Button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!orders && <p className="px-4 py-3 text-sm text-muted-foreground">Loading orders…</p>}
        {orders && left.length === 0 && (
          <p className="border-b border-border px-4 py-3 text-sm text-muted-foreground">
            {total > 0 ? 'Nothing left to deliver' : trip ? 'No orders on this trip' : 'No trip running'}
          </p>
        )}
        {left.length > 0 && <OrderList title="Still to deliver" orders={left} places={places} onShow={onShow} />}
        {failed.length > 0 && <OrderList title="Failed" orders={failed} places={places} onShow={onShow} />}
        {delivered.length > 0 && <OrderList title="Delivered, latest first" orders={[...delivered].reverse()} places={places} onShow={onShow} />}
      </div>
    </section>
  );
}
