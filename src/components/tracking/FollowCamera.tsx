import { useEffect, useRef } from 'react';
import { useMap } from '@/components/ui/map';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';

/** Room the driver card takes on the left, so the truck is centred in what is left. */
const CARD_WIDTH = 276;
const ZOOM = 15;

interface Props {
  driver: TrackedDriver | null;
  following: boolean;
  onDrag: () => void;
}

/** Keeps the picked truck in the middle until the map is dragged. */
export function FollowCamera({ driver, following, onDrag }: Props) {
  const { map, isLoaded } = useMap();
  const followedId = useRef<string | null>(null);
  const { driverId, latitude, longitude, moveMs } = driver ?? {};

  useEffect(() => {
    if (!map || !isLoaded) return;
    map.on('dragstart', onDrag);
    return () => { map.off('dragstart', onDrag); };
  }, [map, isLoaded, onDrag]);

  useEffect(() => {
    if (!following) followedId.current = null;
    if (!map || !isLoaded || !following || !driverId || latitude == null || longitude == null) return;
    const centre = { center: [longitude, latitude] as [number, number], padding: { left: CARD_WIDTH, top: 0, right: 0, bottom: 0 } };
    if (followedId.current === driverId) {
      map.easeTo({ ...centre, duration: moveMs ?? 0, easing: t => t });
    } else {
      // Newly picked, or following again: go straight there, close enough to see the street.
      followedId.current = driverId;
      map.jumpTo({ ...centre, zoom: ZOOM });
    }
  }, [map, isLoaded, following, driverId, latitude, longitude, moveMs]);

  return null;
}
