import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import type { Stop } from '@/hooks/tracking/useTripOrderMarkers';
import { seenAgo, splitStops } from '@/lib/tracking';
import { cn } from '@/lib/utils';

interface Props {
  driver: TrackedDriver;
  tripName: string | null;
  stops: Stop[] | null;
  now: number;
}

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 });

function movement(driver: TrackedDriver, now: number): string {
  if (driver.stale) return `Last seen ${seenAgo(driver.seenAt, now)}`;
  if (driver.speed === null) return 'Seen now';
  return driver.speed > 0.5 ? `Moving, ${(driver.speed * 3.6).toFixed(0)} km/h` : 'Stopped';
}

function placeNote({ order, pin }: Stop): { text: string; warn: boolean } {
  if (pin === null) return { text: `${order.city} · not on the map`, warn: true };
  if (pin && !pin.exact) return { text: `${order.city} · pin is town only`, warn: true };
  return { text: `${order.city} · LKR ${money.format(order.totalAmount)}`, warn: false };
}

export function DriverCard({ driver, tripName, stops, now }: Props) {
  const { left, delivered, failed } = splitStops(stops ?? []);
  const total = stops?.length ?? 0;

  return (
    <section className="absolute bottom-3 left-3 top-3 z-10 flex w-64 flex-col rounded-xl border border-border bg-card">
      <div className="border-b border-border p-4">
        <p className="text-base font-semibold">{driver.driverName}</p>
        {tripName && <p className="text-sm text-muted-foreground">{tripName}</p>}
        {total > 0 && (
          <>
            <p className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tabular-nums">{left.length}</span>
              <span className="text-sm text-muted-foreground">of {total} still to deliver</span>
            </p>
            <div className="mb-1 mt-1.5 flex gap-0.5" aria-hidden="true">
              {Array.from({ length: total }, (_, i) => (
                <span
                  key={i}
                  className={cn('h-1.5 flex-1 rounded-full', i < delivered ? 'bg-brand-green' : i < delivered + failed ? 'bg-destructive' : 'bg-muted')}
                />
              ))}
            </div>
            {failed > 0 && <p className="text-xs text-destructive">{failed} failed</p>}
          </>
        )}
        <p className={cn('mt-1 text-sm', driver.stale ? 'text-brand-warn' : 'text-muted-foreground')}>{movement(driver, now)}</p>
      </div>

      <ol className="min-h-0 flex-1 overflow-y-auto">
        {!stops && <li className="px-4 py-3 text-sm text-muted-foreground">Loading stops…</li>}
        {stops && left.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted-foreground">
            {total > 0 ? 'Nothing left to deliver' : tripName ? 'No orders on this trip' : 'No trip running'}
          </li>
        )}
        {left.map((stop, i) => {
          const note = placeNote(stop);
          return (
            <li key={stop.order.orderId} className="flex gap-2 border-b border-border px-4 py-2.5 text-sm last:border-b-0">
              <span className="w-4 shrink-0 tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0">
                <span className="block truncate">{stop.order.customerName}</span>
                <span className={cn('block text-xs', note.warn ? 'text-brand-warn' : 'text-muted-foreground')}>{note.text}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
