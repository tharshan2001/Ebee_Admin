import { useEffect, useRef, type RefObject } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMap } from '@/components/ui/map';
import { MAX_ZOOM, type ShownTrucks } from './view';

const START = { turn: 0, pitch: 66, zoom: 20.9 };
const TILT = { min: 0, max: 75 };
const ZOOM = { min: 17.5, max: MAX_ZOOM };
/** How far one press of a turn button goes. */
const PRESS = 45;

interface Props {
  driverId: string;
  /** Where each truck is drawn right now, between two reported positions. */
  shown: RefObject<ShownTrucks>;
  /** Room taken on the left by the trip panel. */
  inset: number;
}

/**
 * Stays with a truck, starting behind it. Dragging goes round the truck instead of moving the map, and
 * the side being looked at is kept while the truck turns corners. Mount it again to start from behind.
 */
export function ChaseCamera({ driverId, shown, inset }: Props) {
  const { map } = useMap();
  /** Degrees round the truck from behind it: where the camera is, and where it is going. */
  const look = useRef({ turn: START.turn, to: START.turn, pitch: START.pitch, inset, insetTo: inset });

  useEffect(() => { look.current.insetTo = inset; }, [inset]);

  useEffect(() => {
    if (!map) return;
    // These all move the map off the truck.
    const handlers = [map.dragPan, map.dragRotate, map.scrollZoom, map.doubleClickZoom, map.keyboard];
    handlers.forEach(handler => handler.disable());
    map.stop();
    map.jumpTo({ zoom: START.zoom });

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = '';
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const truck = shown.current.get(driverId);
      // Let the zoom buttons finish: moving the camera would stop them.
      if (!truck || map.isEasing()) return;
      const at = look.current;
      const glide = (now: number, to: number) => (still || Math.abs(to - now) < 0.1 ? to : now + (to - now) * 0.14);
      at.turn = glide(at.turn, at.to);
      at.inset = glide(at.inset, at.insetTo);
      const bearing = truck.heading + at.turn;
      const camera = `${truck.lng} ${truck.lat} ${bearing} ${at.pitch} ${at.inset}`;
      if (camera === last) return;
      last = camera;
      map.jumpTo({ center: [truck.lng, truck.lat], bearing, pitch: at.pitch, padding: { left: at.inset, top: 0, right: 0, bottom: 0 } });
    };
    follow();

    const area = map.getCanvasContainer();
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY }; };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const at = look.current;
      at.to -= (e.clientX - from.x) * 0.4;
      at.turn = at.to;
      at.pitch = Math.min(Math.max(at.pitch - (e.clientY - from.y) * 0.3, TILT.min), TILT.max);
      from = { x: e.clientX, y: e.clientY };
    };
    const up = () => { from = null; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      map.jumpTo({ zoom: Math.min(Math.max(map.getZoom() - e.deltaY * 0.004, ZOOM.min), ZOOM.max) });
    };
    area.addEventListener('pointerdown', down);
    area.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener('pointerdown', down);
      area.removeEventListener('wheel', wheel);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      handlers.forEach(handler => handler.enable());
    };
  }, [map, driverId, shown]);

  return (
    <div className="absolute bottom-16 right-3 z-10 flex items-center gap-1 rounded-full border border-border bg-card py-0.5 pl-4 pr-0.5">
      <span className="mr-2 text-xs text-muted-foreground">Drag to look around the truck</span>
      <Button variant="ghost" size="icon" className="size-8" aria-label="Turn the truck left" title="Turn left" onClick={() => { look.current.to += PRESS; }}>
        <RotateCw className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" className="size-8" aria-label="Turn the truck right" title="Turn right" onClick={() => { look.current.to -= PRESS; }}>
        <RotateCcw className="size-4" />
      </Button>
    </div>
  );
}
