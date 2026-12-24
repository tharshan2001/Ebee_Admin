import { useCallback, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LocateFixed } from 'lucide-react';
import { Map as MapContainer, MapControls, type MapRef } from '@/components/ui/map';
import { Button } from '@/components/ui/button';
import { ChaseCamera } from '@/components/tracking/ChaseCamera';
import { DriverCard } from '@/components/tracking/DriverCard';
import { DriverMarkers } from '@/components/tracking/DriverMarkers';
import { DriverTabs } from '@/components/tracking/DriverTabs';
import { FollowCamera } from '@/components/tracking/FollowCamera';
import { useDriverTracking } from '@/hooks/tracking/useDriverTracking';
import type { ShownTrucks, TrackingView } from '@/components/tracking/view';
import { OrderPins } from '@/components/tracking/OrderPins';
import { useOrderPlaces } from '@/hooks/tracking/useOrderPlaces';
import { useTripOrderMarkers } from '@/hooks/tracking/useTripOrderMarkers';
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed';

// The chase view uses the style with 3D buildings.
const STYLES = {
  chase: 'https://tiles.openfreemap.org/styles/liberty',
  overview: 'https://tiles.openfreemap.org/styles/bright',
};
const SRI_LANKA_CENTER: [number, number] = [80.5, 8.5];

export default function Tracking() {
  const { drivers, connected, loaded, now } = useDriverTracking();
  // In the address, so a trip can link straight to its driver.
  const [searchParams, setSearchParams] = useSearchParams();
  const pickedId = searchParams.get('driver');
  const [following, setFollowing] = useState(true);
  const [view, setView] = useState<TrackingView>('overview');
  /** Goes up to start chasing from behind again. */
  const [chase, setChase] = useState(0);
  const shown = useRef<ShownTrucks>(new Map());
  // The one picked; with nobody picked, the first who is moving about.
  const driver = (pickedId ? drivers.find(d => d.driverId === pickedId) : drivers.find(d => !d.stale) ?? drivers[0]) ?? null;
  const orders = useTripOrderMarkers(driver?.driverId ?? null);
  const places = useOrderPlaces(orders);
  const { activeTrips } = useActiveTripsFeed();
  const trip = activeTrips.find(t => t.driverId === (driver?.driverId ?? pickedId)) ?? null;

  const pick = useCallback((driverId: string) => {
    setSearchParams({ driver: driverId }, { replace: true });
    setFollowing(true);
  }, [setSearchParams]);
  const show = (next: TrackingView) => {
    setView(next);
    setFollowing(true);
    setChase(n => n + 1);
  };
  const stopFollowing = useCallback(() => setFollowing(false), []);
  const map = useRef<MapRef>(null);
  const showOrder = (orderId: string) => {
    const place = places.find(p => p.orders.some(o => o.orderId === orderId));
    if (!place) return;
    setFollowing(false);
    map.current?.flyTo({ center: place.at, zoom: place.town ? 14 : 16 });
  };

  return (
    <div className="flex h-full flex-col">
      <DriverTabs drivers={drivers} selectedId={driver?.driverId ?? null} connected={connected} now={now} onPick={pick} />

      <div className="relative flex-1">
        <MapContainer
          ref={map}
          center={SRI_LANKA_CENTER}
          zoom={7}
          maxPitch={75}
          className="h-full w-full"
          showAttribution={false}
          styles={{ light: STYLES[view], dark: STYLES[view] }}
        >
          <MapControls position="top-right" showZoom showCompass={view === 'overview'} />
          <FollowCamera driver={driver} places={places} following={following && view === 'overview'} onDrag={stopFollowing} />
          <OrderPins places={places} />
          <DriverMarkers drivers={drivers} shown={shown} onPick={pick} />
          {driver && following && view === 'chase' && <ChaseCamera key={`${driver.driverId} ${chase}`} driverId={driver.driverId} shown={shown} />}
        </MapContainer>

        {!driver && pickedId && loaded && (
          <section role="status" className="absolute left-3 top-3 z-10 w-64 rounded-xl border border-border bg-card p-4">
            <p className="text-base font-semibold">{trip?.driverName ?? 'This driver'}</p>
            <p className="mt-1 text-sm text-brand-warn">No location in the last 5 minutes</p>
            <p className="mt-1 text-sm text-muted-foreground">The truck shows here once the driver's phone sends its location again.</p>
            {trip && (
              <Button variant="outline" size="sm" className="mt-3 w-full" nativeButton={false} render={<Link to={`/trips/${trip.id}`} />}>Open trip</Button>
            )}
          </section>
        )}

        {driver && (
          <>
            <DriverCard driver={driver} trip={trip} orders={orders} places={places} now={now} onShow={showOrder} />
            <div className="absolute bottom-3 right-3 z-10 flex gap-2">
              <div role="group" aria-label="Map view" className="flex gap-1 rounded-lg border border-border bg-card p-0.5">
                {(['overview', 'chase'] as const).map(option => (
                  <Button
                    key={option}
                    variant={view === option ? 'default' : 'ghost'}
                    size="sm"
                    aria-pressed={view === option}
                    onClick={() => show(option)}
                  >
                    {option === 'chase' ? 'Chase' : 'Overview'}
                  </Button>
                ))}
              </div>
              <Button
                variant={following ? 'default' : 'outline'}
                size="sm"
                aria-pressed={following}
                onClick={() => setFollowing(f => !f)}
              >
                <LocateFixed className="mr-1.5 size-4" />
                Follow {driver.driverName.split(' ')[0]}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
