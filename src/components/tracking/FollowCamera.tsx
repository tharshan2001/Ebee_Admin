import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { useMap } from '@/components/ui/map';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import type { OrderPlace } from '@/hooks/tracking/useOrderPlaces';

const PITCH = 40;
/** With no orders to fit in. */
const ZOOM = 14;
const MOVES = ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart'] as const;
/** Sent with this camera's own moves, to tell them from the user's. */
const OWN = { byCamera: true };

interface Props {
  driverId: string | null;
  /** Null when the driver's location is not known: then only the orders are shown. */
  driver: TrackedDriver | null;
  /** Kept in sight as well as the truck. */
  places: OrderPlace[];
  /** False while the chase camera has the map, or once the user has moved it. */
  following: boolean;
  /** Room taken on the left by the trip panel. */
  inset: number;
  /** The user dragged, zoomed or turned the map. */
  onMoved: () => void;
}

/** The overview: keeps the picked driver's truck and its whole trip in sight until the user moves the map. */
export function FollowCamera({ driverId, driver, places, inset, following, onMoved }: Props) {
  const { map, isLoaded } = useMap();
  /** The driver the camera is already set up for. */
  const settledOn = useRef<string | null>(null);
  const { latitude, longitude, moveMs } = driver ?? {};

  // Any move that is not this camera's own is the user's: leave the map where they put it.
  useEffect(() => {
    if (!map || !isLoaded || !following) return;
    const moved = (event: object) => { if (!('byCamera' in event)) onMoved(); };
    MOVES.forEach(type => map.on(type, moved));
    return () => MOVES.forEach(type => { map.off(type, moved); });
  }, [map, isLoaded, following, onMoved]);

  useEffect(() => {
    if (!following) settledOn.current = null;
    if (!map || !isLoaded || !following || !driverId) return;
    const truck: [number, number] | null = latitude == null || longitude == null ? null : [longitude, latitude];
    const start = truck ?? places[0]?.at;
    if (!start) return;
    const target = {
      center: start,
      bearing: 0,
      zoom: ZOOM,
      padding: { left: inset, top: 0, right: 0, bottom: 0 },
    };
    if (places.length > 0) {
      const bounds = places.reduce((b, place) => b.extend(place.at), new maplibregl.LngLatBounds(start, start));
      map.setPadding(target.padding, OWN);
      const whole = map.cameraForBounds(bounds, { padding: 60, maxZoom: 15, bearing: 0 });
      if (whole?.center && whole.zoom != null) {
        const center = maplibregl.LngLat.convert(whole.center);
        target.center = [center.lng, center.lat];
        target.zoom = whole.zoom;
      }
    }
    if (settledOn.current === driverId) {
      map.easeTo({ ...target, duration: moveMs ?? 0, easing: t => t }, OWN);
    } else {
      // Newly picked, back from chasing, or following again: go straight there.
      settledOn.current = driverId;
      map.jumpTo({ ...target, pitch: PITCH }, OWN);
    }
  }, [map, isLoaded, following, driverId, latitude, longitude, moveMs, places, inset]);

  return null;
}
