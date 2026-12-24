import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { useMap } from '@/components/ui/map';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import type { OrderPlace } from '@/hooks/tracking/useOrderPlaces';
import { CARD_WIDTH } from './view';

const PITCH = 40;
/** With no orders to fit in. */
const ZOOM = 14;

interface Props {
  driver: TrackedDriver | null;
  /** Kept in sight as well as the truck. */
  places: OrderPlace[];
  /** False while the chase camera has the map, or after a drag. */
  following: boolean;
  onDrag: () => void;
}

/** The overview: keeps the picked truck and its whole trip in sight until the map is dragged. */
export function FollowCamera({ driver, places, following, onDrag }: Props) {
  const { map, isLoaded } = useMap();
  /** The driver the camera is already set up for. */
  const settledOn = useRef<string | null>(null);
  const { driverId, latitude, longitude, moveMs } = driver ?? {};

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
      bearing: 0,
      zoom: ZOOM,
      padding: { left: CARD_WIDTH, top: 0, right: 0, bottom: 0 },
    };
    if (places.length > 0) {
      const bounds = places.reduce((b, place) => b.extend(place.at), new maplibregl.LngLatBounds(target.center, target.center));
      map.setPadding(target.padding);
      const whole = map.cameraForBounds(bounds, { padding: 60, maxZoom: 15, bearing: 0 });
      if (whole?.center && whole.zoom != null) {
        const center = maplibregl.LngLat.convert(whole.center);
        target.center = [center.lng, center.lat];
        target.zoom = whole.zoom;
      }
    }
    if (settledOn.current === driverId) {
      map.easeTo({ ...target, duration: moveMs ?? 0, easing: t => t });
    } else {
      // Newly picked, back from chasing, or following again: go straight there.
      settledOn.current = driverId;
      map.jumpTo({ ...target, pitch: PITCH });
    }
  }, [map, isLoaded, following, driverId, latitude, longitude, moveMs, places]);

  return null;
}
