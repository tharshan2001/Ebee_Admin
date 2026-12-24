import { useState, useEffect, useMemo } from 'react';
import { subscribe, connect, send, onConnectionChange } from '@/lib/websocket/stompClient';
import type { DriverLocationUpdate } from '../../types';

export type { DriverLocationUpdate };

const STOMP_TOPIC = '/topic/driver-locations';
const STOMP_SNAPSHOT_TOPIC = '/user/queue/driver-locations-snapshot';
const STOMP_SNAPSHOT_REQUEST = '/app/driver-locations/snapshot';

/** Silent for this long: shown greyed, with when they were last heard from. */
const STALE_MS = 30_000;
/** Silent for this long: taken off the map. The server forgets them at the same point. */
const GONE_MS = 5 * 60_000;
const TICK_MS = 5_000;

export interface TrackedDriver extends DriverLocationUpdate {
  /** When this position was true, by this computer's clock. */
  seenAt: number;
  /** How long the overview takes to move to it: the gap since the one before. */
  moveMs: number;
  /** The last direction of travel; a stopped truck keeps facing it. */
  heading: number;
  stale: boolean;
}

type Known = Omit<TrackedDriver, 'stale'>;

function merge(known: Known | undefined, loc: DriverLocationUpdate): Known {
  // The server says how old the position is, so a wrong clock on this computer does not matter.
  const seenAt = Date.now() - (loc.ageSeconds ?? 0) * 1000;
  const moving = loc.bearing !== null && (loc.speed ?? 0) > 0.5;
  return {
    ...loc,
    seenAt,
    moveMs: known ? Math.min(Math.max(seenAt - known.seenAt, 300), 6000) : 0,
    heading: moving ? loc.bearing! : known?.heading ?? loc.bearing ?? 0,
  };
}

export function useDriverTracking() {
  const [known, setKnown] = useState<Map<string, Known>>(new Map());
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  /** The server has said who is on the road, so a driver who is missing really has no location. */
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const unsubSnapshot = subscribe(STOMP_SNAPSHOT_TOPIC, (message) => {
      try {
        const batch: DriverLocationUpdate[] = JSON.parse(message.body);
        setNow(Date.now());
        setLoaded(true);
        // The snapshot is everyone the server still knows of, so anyone missing from it goes.
        setKnown(prev => new Map(batch.map(loc => [loc.driverId, merge(prev.get(loc.driverId), loc)])));
      } catch (e) {
        console.error('[useDriverTracking] Snapshot parse error:', e);
      }
    });

    const unsubLive = subscribe(STOMP_TOPIC, (message) => {
      try {
        const loc: DriverLocationUpdate = JSON.parse(message.body);
        setNow(Date.now());
        setKnown(prev => new Map(prev).set(loc.driverId, merge(prev.get(loc.driverId), loc)));
      } catch (e) {
        console.error('[useDriverTracking] Live parse error:', e);
      }
    });

    // Ask for everyone's position on every connection: updates sent while it was down are lost.
    const unwatch = onConnectionChange((isConnected) => {
      setConnected(isConnected);
      if (isConnected) send(STOMP_SNAPSHOT_REQUEST);
    });

    connect().catch((err) => console.error('[useDriverTracking] Connect failed:', err));
    const tick = setInterval(() => setNow(Date.now()), TICK_MS);

    return () => {
      clearInterval(tick);
      unwatch();
      unsubSnapshot();
      unsubLive();
    };
  }, []);

  const drivers = useMemo((): TrackedDriver[] => [...known.values()]
    .filter(d => now - d.seenAt < GONE_MS)
    .map(d => ({ ...d, stale: now - d.seenAt >= STALE_MS })), [known, now]);

  return { drivers, connected, loaded, now };
}
