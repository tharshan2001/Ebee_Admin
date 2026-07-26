import { useState, useEffect } from 'react';
import { subscribe, connect, send } from '@/lib/stompClient';
import type { DriverLocation } from '../types';

const STOMP_TOPIC = '/topic/driver-locations';
const STOMP_SNAPSHOT_TOPIC = '/user/queue/driver-locations-snapshot';
const STOMP_SNAPSHOT_REQUEST = '/app/driver-locations/snapshot';

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocation[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // Subscribe to snapshot (batch) before connecting
    const unsubSnapshot = subscribe(STOMP_SNAPSHOT_TOPIC, (message) => {
      try {
        const batch: DriverLocation[] = JSON.parse(message.body);
        if (!cancelled && Array.isArray(batch)) {
          setLocations(batch);
        }
      } catch {
        // silent
      }
    });

    // Subscribe to live stream (single location)
    const unsubLive = subscribe(STOMP_TOPIC, (message) => {
      try {
        const loc: DriverLocation = JSON.parse(message.body);
        if (cancelled) return;
        setLocations((prev) => {
          const existing = prev.findIndex((l) => l.driverId === loc.driverId);
          if (existing >= 0) {
            const next = [...prev];
            next[existing] = loc;
            return next;
          }
          return [...prev, loc];
        });
      } catch {
        // silent
      }
    });

    // Connect and request snapshot
    connect().then(() => {
      if (cancelled) return;
      setConnected(true);
      send(STOMP_SNAPSHOT_REQUEST);
    }).catch((err) => {
      console.error('[useDriverTracking] Connect failed:', err);
    });

    return () => {
      cancelled = true;
      unsubSnapshot();
      unsubLive();
      setConnected(false);
    };
  }, []);

  return { locations, connected };
}
