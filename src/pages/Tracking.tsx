import { useCallback, useMemo, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { Map as MapContainer, MapControls } from '@/components/ui/map';
import { Button } from '@/components/ui/button';
import { DriverCard } from '@/components/tracking/DriverCard';
import { DriverMarkers } from '@/components/tracking/DriverMarkers';
import { DriverTabs } from '@/components/tracking/DriverTabs';
import { FollowCamera } from '@/components/tracking/FollowCamera';
import { StopPins } from '@/components/tracking/StopPins';
import { useDriverTracking } from '@/hooks/tracking/useDriverTracking';
import type { TrackingView } from '@/components/tracking/view';
import { useTripOrderMarkers } from '@/hooks/tracking/useTripOrderMarkers';
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed';
import { splitStops } from '@/lib/tracking';

// The chase view uses the style with 3D buildings.
const STYLES = {
  chase: 'https://tiles.openfreemap.org/styles/liberty',
  top: 'https://tiles.openfreemap.org/styles/bright',
};
const SRI_LANKA_CENTER: [number, number] = [80.5, 8.5];

export default function Tracking() {
  const { drivers, connected, now } = useDriverTracking();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [following, setFollowing] = useState(true);
  const [view, setView] = useState<TrackingView>('chase');
  // The one picked, while they are still on the map; otherwise the first who is moving about.
  const driver = drivers.find(d => d.driverId === pickedId)
    ?? drivers.find(d => !d.stale) ?? drivers[0] ?? null;
  const stops = useTripOrderMarkers(driver?.driverId ?? null);
  const left = useMemo(() => splitStops(stops ?? []).left, [stops]);
  const { activeTrips } = useActiveTripsFeed();
  const tripName = activeTrips.find(t => t.driverId === driver?.driverId)?.name ?? null;

  const pick = useCallback((driverId: string) => {
    setPickedId(driverId);
    setFollowing(true);
  }, []);
  const stopFollowing = useCallback(() => setFollowing(false), []);

  return (
    <div className="flex h-full flex-col">
      <DriverTabs drivers={drivers} selectedId={driver?.driverId ?? null} connected={connected} now={now} onPick={pick} />

      <div className="relative flex-1">
        <MapContainer
          center={SRI_LANKA_CENTER}
          zoom={7}
          className="h-full w-full"
          showAttribution={false}
          styles={{ light: STYLES[view], dark: STYLES[view] }}
        >
          <MapControls position="top-right" showZoom showCompass />
          <FollowCamera driver={driver} view={view} following={following} onDrag={stopFollowing} />
          <DriverMarkers drivers={drivers} view={view} onPick={pick} />
          <StopPins stops={left} />
        </MapContainer>

        {driver && (
          <>
            <DriverCard driver={driver} tripName={tripName} stops={stops} now={now} />
            <div className="absolute bottom-3 right-3 z-10 flex gap-2">
              <div role="group" aria-label="Map view" className="flex gap-1 rounded-lg border border-border bg-card p-0.5">
                {(['chase', 'top'] as const).map(option => (
                  <Button
                    key={option}
                    variant={view === option ? 'default' : 'ghost'}
                    size="sm"
                    aria-pressed={view === option}
                    onClick={() => { setView(option); setFollowing(true); }}
                  >
                    {option === 'chase' ? 'Chase' : 'Top'}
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
