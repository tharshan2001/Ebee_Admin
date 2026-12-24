import { useEffect, useRef, useState, type RefObject } from 'react';
import maplibregl from 'maplibre-gl';
import { useMap } from '@/components/ui/map';
import type { TrackedDriver } from '@/hooks/tracking/useDriverTracking';
import { Playback } from './playback';
import { TruckPainter } from './truckPainter';
import type { ShownTrucks } from './view';

interface Truck {
  marker: maplibregl.Marker;
  picture: HTMLCanvasElement;
  name: HTMLElement;
  playback: Playback;
}

interface Props {
  drivers: TrackedDriver[];
  /** The others carry their driver's name, so nobody takes them for this one's. */
  pickedId: string | null;
  /** Kept up to date with where each truck is drawn, for the chase camera. */
  shown: RefObject<ShownTrucks>;
  onPick: (driverId: string) => void;
}

/** One truck per driver, driving from one reported position to the next. */
export function DriverMarkers({ drivers, pickedId, shown, onPick }: Props) {
  const { map, isLoaded } = useMap();
  const trucks = useRef(new Map<string, Truck>());
  const pick = useRef(onPick);
  const [painter, setPainter] = useState<TruckPainter | null>(null);

  useEffect(() => { pick.current = onPick; }, [onPick]);

  useEffect(() => {
    if (!map || !isLoaded) return;

    drivers.forEach(driver => {
      const to = { lat: driver.latitude, lng: driver.longitude, heading: driver.heading };
      let truck = trucks.current.get(driver.driverId);
      if (!truck) {
        // The marker is a point on the road; the picture stands on it.
        const element = document.createElement('div');
        const picture = document.createElement('canvas');
        picture.setAttribute('role', 'img');
        picture.setAttribute('aria-label', driver.driverName);
        picture.style.position = 'absolute';
        picture.style.cursor = 'pointer';
        picture.addEventListener('click', () => pick.current(driver.driverId));
        const name = document.createElement('span');
        name.className = 'pointer-events-none absolute left-0 top-3 -translate-x-1/2 whitespace-nowrap rounded-full border border-border bg-card px-2 py-0.5 font-sans text-xs font-medium text-foreground';
        name.textContent = driver.driverName;
        element.append(picture, name);
        const marker = new maplibregl.Marker({ element, anchor: 'center', subpixelPositioning: true })
          .setLngLat([to.lng, to.lat])
          .addTo(map);
        element.style.zIndex = '1';
        truck = { marker, picture, name, playback: new Playback(to, driver.seenAt) };
        trucks.current.set(driver.driverId, truck);
        shown.current.set(driver.driverId, to);
      }
      truck.name.hidden = driver.driverId === pickedId;
      truck.playback.add(to, driver.seenAt);
      truck.picture.style.filter = driver.stale ? 'grayscale(1)' : '';
      truck.marker.setOpacity(driver.stale ? '0.55' : '1');
    });

    trucks.current.forEach((truck, id) => {
      if (drivers.some(d => d.driverId === id)) return;
      truck.marker.remove();
      trucks.current.delete(id);
      shown.current.delete(id);
    });
  }, [drivers, pickedId, map, isLoaded, shown]);

  useEffect(() => {
    let loaded: TruckPainter | null = null;
    let gone = false;
    TruckPainter.load()
      .then(ready => {
        if (gone) return ready.dispose();
        loaded = ready;
        setPainter(ready);
      })
      .catch(err => console.error('[DriverMarkers] Truck model failed to load:', err));
    return () => { gone = true; loaded?.dispose(); };
  }, []);

  // Moved every frame; the picture is drawn again only when the truck or the map has turned.
  useEffect(() => {
    if (!map) return;
    let next = 0;
    const draw = () => {
      const camera = {
        zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), eye: map.transform.cameraToCenterDistance,
      };
      const now = Date.now();
      trucks.current.forEach((truck, id) => {
        const at = truck.playback.step(now);
        const before = shown.current.get(id);
        if (!before || before.lat !== at.lat || before.lng !== at.lng) truck.marker.setLngLat([at.lng, at.lat]);
        shown.current.set(id, at);
        const moved = before ? new maplibregl.LngLat(before.lng, before.lat).distanceTo(new maplibregl.LngLat(at.lng, at.lat)) : 0;
        painter?.paint(truck.picture, { heading: at.heading, moved, ...camera });
      });
      next = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(next);
  }, [map, painter, shown]);

  useEffect(() => {
    const all = trucks.current;
    return () => {
      all.forEach(truck => truck.marker.remove());
      all.clear();
    };
  }, [map]);

  return null;
}
