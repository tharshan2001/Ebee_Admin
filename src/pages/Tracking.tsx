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
import { useTripOrderMarkers } from '@/hooks/tracking/useTripOrderMarkers';
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed';
import { splitStops } from '@/lib/tracking';

const STYLE = 'https://tiles.openfreemap.org/styles/bright';
const SRI_LANKA_CENTER: [number, number] = [80.5, 8.5];

export default function Tracking() {
  const { drivers, connected, now } = useDriverTracking();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [following, setFollowing] = useState(true);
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
          styles={{ light: STYLE, dark: STYLE }}
        >
          <MapControls position="top-right" showZoom showCompass />
          <FollowCamera driver={driver} following={following} onDrag={stopFollowing} />
          <DriverMarkers drivers={drivers} onPick={pick} />
          <StopPins stops={left} />
        </MapContainer>

        {driver && (
          <>
            <DriverCard driver={driver} tripName={tripName} stops={stops} now={now} />
            <Button
              variant={following ? 'default' : 'outline'}
              size="sm"
              className="absolute bottom-3 right-3 z-10"
              aria-pressed={following}
              onClick={() => setFollowing(f => !f)}
            >
              <LocateFixed className="mr-1.5 size-4" />
              Follow {driver.driverName.split(' ')[0]}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
