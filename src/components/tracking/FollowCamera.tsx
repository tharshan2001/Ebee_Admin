import { useEffect, useRef } from 'react';
import { useMap } from '@/components/ui/map';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import type { TrackingView } from './view';

/** Room the driver card takes on the left, so the truck is centred in what is left. */
const CARD_WIDTH = 276;
const CAMERA = {
  chase: { pitch: 65, zoom: 17 },
  top: { pitch: 0, zoom: 14 },
};

interface Props {
  driver: TrackedDriver | null;
  view: TrackingView;
  following: boolean;
  onDrag: () => void;
}

/** Keeps the picked truck in the middle until the map is dragged. */
export function FollowCamera({ driver, view, following, onDrag }: Props) {
  const { map, isLoaded } = useMap();
  /** The driver and view the camera is already set up for. */
  const settledOn = useRef<string | null>(null);
  const { driverId, latitude, longitude, heading, moveMs } = driver ?? {};

  useEffect(() => {
    if (!map || !isLoaded) return;
    map.on('dragstart', onDrag);
    return () => { map.off('dragstart', onDrag); };
  }, [map, isLoaded, onDrag]);

  useEffect(() => {
    if (!following) settledOn.current = null;
    if (!map || !isLoaded || !following || !driverId || latitude == null || longitude == null) return;
    const target = {
      center: [longitude, latitude] as [number, number],
      bearing: view === 'chase' ? heading ?? 0 : 0,
      padding: { left: CARD_WIDTH, top: 0, right: 0, bottom: 0 },
    };
    if (settledOn.current === `${driverId} ${view}`) {
      map.easeTo({ ...target, duration: moveMs ?? 0, easing: t => t });
    } else {
      // Newly picked, another view, or following again: go straight there.
      settledOn.current = `${driverId} ${view}`;
      map.jumpTo({ ...target, ...CAMERA[view] });
    }
  }, [map, isLoaded, view, following, driverId, latitude, longitude, heading, moveMs]);

  return null;
}
