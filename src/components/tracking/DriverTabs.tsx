import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import { initials, seenAgo } from '@/lib/tracking';
import { cn } from '@/lib/utils';

interface Props {
  drivers: TrackedDriver[];
  /** The picked driver, when their location is not known and so they are not among the others. */
  missing: string | null;
  selectedId: string | null;
  connected: boolean;
  now: number;
  onPick: (driverId: string) => void;
}

export function DriverTabs({ drivers, missing, selectedId, connected, now, onPick }: Props) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-border bg-card px-4 py-2">
      <div role="tablist" aria-label="Drivers" className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
        {missing && (
          <button type="button" role="tab" aria-selected className="flex shrink-0 items-center gap-2 rounded-full border border-transparent bg-muted py-1 pl-1 pr-3.5 text-sm font-medium">
            <span className="flex size-7 items-center justify-center rounded-full bg-card text-xs font-semibold">{initials(missing)}</span>
            {missing}
            <span className="text-brand-warn">No location</span>
          </button>
        )}
        {drivers.length === 0 && !missing && <span className="py-1.5 text-sm text-muted-foreground">No one is on the road</span>}
        {drivers.map(driver => {
          const picked = driver.driverId === selectedId;
          return (
            <button
              key={driver.driverId}
              type="button"
              role="tab"
              aria-selected={picked}
              onClick={() => onPick(driver.driverId)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm transition-colors',
                picked ? 'border-transparent bg-brand-green/15 font-medium' : 'border-border text-muted-foreground hover:bg-muted',
              )}
            >
              {driver.photoUrl ? (
                <img src={driver.photoUrl} alt="" className="size-7 rounded-full object-cover" />
              ) : (
                <span className={cn('flex size-7 items-center justify-center rounded-full text-xs font-semibold', picked ? 'bg-brand-green text-white' : 'bg-muted')}>
                  {initials(driver.driverName)}
                </span>
              )}
              {driver.driverName}
              {driver.stale && <span className="text-brand-warn">{seenAgo(driver.seenAt, now)}</span>}
            </button>
          );
        })}
      </div>
      <span className="flex shrink-0 items-center gap-2 text-sm font-medium">
        <span className={cn('size-2.5 rounded-full', connected ? 'bg-brand-green' : 'bg-destructive')} />
        {connected ? 'Live' : 'Offline'}
      </span>
    </div>
  );
}
