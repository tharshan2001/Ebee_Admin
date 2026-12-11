import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { useMap } from '@/components/ui/map';
import { renderTruckToDataUrl } from './TruckMarker3D';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import type { TrackingView } from './view';

interface Point { lat: number; lng: number; heading: number }

interface Truck {
  marker: maplibregl.Marker;
  from: Point;
  to: Point;
  shown: Point;
  startedAt: number;
  moveMs: number;
}

/** Chase shows the 3D truck upright; top shows it from above, turned to its heading. */
const LOOK = {
  chase: { picture: 'back', size: 128, alignment: 'viewport' },
  top: { picture: 'top', size: 80, alignment: 'map' },
} as const;

function dress(truck: Truck, view: TrackingView) {
  const { picture, size, alignment } = LOOK[view];
  const element = truck.marker.getElement() as HTMLImageElement;
  element.src = renderTruckToDataUrl(128, picture);
  element.style.width = element.style.height = `${size}px`;
  truck.marker.setRotationAlignment(alignment);
}

function place(truck: Truck, progress: number, view: TrackingView) {
  const { from, to } = truck;
  const turn = ((to.heading - from.heading + 540) % 360) - 180;
  truck.shown = {
    lat: from.lat + (to.lat - from.lat) * progress,
    lng: from.lng + (to.lng - from.lng) * progress,
    heading: from.heading + turn * progress,
  };
  // The drawing from above points up the screen, which is north.
  truck.marker.setLngLat([truck.shown.lng, truck.shown.lat]).setRotation(view === 'top' ? truck.shown.heading : 0);
}

/** One truck per driver, sliding between positions. */
interface Props {
  drivers: TrackedDriver[];
  view: TrackingView;
  onPick: (driverId: string) => void;
}

export function DriverMarkers({ drivers, view, onPick }: Props) {
  const { map, isLoaded } = useMap();
  const trucks = useRef(new Map<string, Truck>());
  const frame = useRef<number | null>(null);
  const pick = useRef(onPick);
  const viewRef = useRef(view);

  useEffect(() => { pick.current = onPick; }, [onPick]);

  useEffect(() => {
    if (!map || !isLoaded) return;

    drivers.forEach(driver => {
      const to = { lat: driver.latitude, lng: driver.longitude, heading: driver.heading };
      let truck = trucks.current.get(driver.driverId);
      if (!truck) {
        const element = document.createElement('img');
        element.alt = driver.driverName;
        element.style.cursor = 'pointer';
        element.addEventListener('click', () => pick.current(driver.driverId));
        const marker = new maplibregl.Marker({ element, anchor: 'center' })
          .setLngLat([to.lng, to.lat])
          .addTo(map);
        truck = { marker, from: to, to, shown: to, startedAt: 0, moveMs: 0 };
        trucks.current.set(driver.driverId, truck);
        dress(truck, viewRef.current);
        place(truck, 1, viewRef.current);
      } else if (truck.to.lat !== to.lat || truck.to.lng !== to.lng || truck.to.heading !== to.heading) {
        truck.from = truck.shown;
        truck.to = to;
        truck.startedAt = performance.now();
        truck.moveMs = driver.moveMs;
      }
      const element = truck.marker.getElement();
      element.style.filter = driver.stale ? 'grayscale(1)' : '';
      truck.marker.setOpacity(driver.stale ? '0.55' : '1');
    });

    trucks.current.forEach((truck, id) => {
      if (drivers.some(d => d.driverId === id)) return;
      truck.marker.remove();
      trucks.current.delete(id);
    });

    const animate = () => {
      let moving = false;
      const now = performance.now();
      trucks.current.forEach(truck => {
        if (truck.shown.lat === truck.to.lat && truck.shown.lng === truck.to.lng && truck.shown.heading === truck.to.heading) return;
        const progress = truck.moveMs ? Math.min((now - truck.startedAt) / truck.moveMs, 1) : 1;
        place(truck, progress, viewRef.current);
        if (progress === 1) truck.shown = truck.to;
        else moving = true;
      });
      frame.current = moving ? requestAnimationFrame(animate) : null;
    };
    if (frame.current === null) frame.current = requestAnimationFrame(animate);
  }, [drivers, map, isLoaded]);

  useEffect(() => {
    viewRef.current = view;
    trucks.current.forEach(truck => {
      dress(truck, view);
      place(truck, 1, view);
    });
  }, [view]);

  useEffect(() => {
    const all = trucks.current;
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      all.forEach(truck => truck.marker.remove());
      all.clear();
    };
  }, [map]);

  return null;
}
