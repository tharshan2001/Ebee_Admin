import { useCallback, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LocateFixed } from 'lucide-react';
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { cn } from '@/lib/utils'
import { Map as MapContainer, MapControls, type MapRef } from '@/components/ui/map';
import { Button } from '@/components/ui/button';
import { ChaseCamera } from '@/components/tracking/ChaseCamera';
import { DriverCard } from '@/components/tracking/DriverCard';
import { DriverMarkers } from '@/components/tracking/DriverMarkers';
import { DriverTabs } from '@/components/tracking/DriverTabs';
import { FollowCamera } from '@/components/tracking/FollowCamera';
import { useDriverTracking } from '@/hooks/tracking/useDriverTracking';
import { RealRoads } from '@/components/tracking/RealRoads';
import { CARD_WIDTH, MAX_ZOOM, type ShownTrucks, type TrackingView } from '@/components/tracking/view';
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
  const [pickedView, setView] = useState<TrackingView>('overview');
  /** Goes up to start chasing from behind again. */
  const [chase, setChase] = useState(0);
  const shown = useRef<ShownTrucks>(new Map());
  const [panelOpen, setPanelOpen] = useState(true);
  const inset = panelOpen ? CARD_WIDTH : 0;
  // The one picked; with nobody picked, the first who is moving about.
  const driver = (pickedId ? drivers.find(d => d.driverId === pickedId) : drivers.find(d => !d.stale) ?? drivers[0]) ?? null;
  const driverId = driver?.driverId ?? pickedId;
  // There is nothing to chase without a location.
  const view = driver ? pickedView : 'overview';
  const orders = useTripOrderMarkers(driverId);
  const places = useOrderPlaces(orders);
  const { activeTrips } = useActiveTripsFeed();
  const trip = activeTrips.find(t => t.driverId === driverId) ?? null;
  const name = driver?.driverName ?? (pickedId && loaded ? trip?.driverName ?? 'This driver' : null);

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
      <DriverTabs drivers={drivers} missing={driver ? null : name} selectedId={driver?.driverId ?? null} connected={connected} now={now} onPick={pick} />

      <div className="relative flex-1 overflow-hidden">
        <MapContainer
          ref={map}
          center={SRI_LANKA_CENTER}
          zoom={7}
          maxPitch={75}
          maxZoom={MAX_ZOOM}
          className="h-full w-full"
          showAttribution={false}
          styles={{ light: STYLES[view], dark: STYLES[view] }}
        >
          <MapControls position="top-right" showZoom showCompass={view === 'overview'} />
          <FollowCamera driverId={driverId} driver={driver} places={places} following={following && view === 'overview'} inset={inset} onMoved={stopFollowing} />
          {view === 'chase' && <RealRoads />}
          <OrderPins places={places} />
          <DriverMarkers drivers={drivers} pickedId={driverId} shown={shown} onPick={pick} />
          {driver && following && view === 'chase' && <ChaseCamera key={`${driver.driverId} ${chase}`} driverId={driver.driverId} shown={shown} inset={inset} />}
        </MapContainer>

        {name && (
          <DriverCard driverName={name} driver={driver} trip={trip} orders={orders} places={places} now={now} onShow={showOrder} open={panelOpen} onOpenChange={setPanelOpen} />
        )}
        {driver && (
            <div className="absolute bottom-3 right-3 z-10 flex gap-2">
              <div role="group" aria-label="Map view" className="flex gap-1 rounded-lg border border-border bg-card p-0.5">
                {(['overview', 'chase'] as const).map(option => (
                  <Button
                    key={option}
                    variant="ghost"
                    size="sm"
                    className={cn('relative isolate rounded-full', view === option && 'text-black hover:bg-transparent hover:text-black')}
                    aria-pressed={view === option}
                    onClick={() => show(option)}
                  >
                    {view === option && <GlideHighlight group="map-view" radius={999} className="bg-brand-green shadow-none" />}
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
        )}
      </div>
    </div>
  );
}
