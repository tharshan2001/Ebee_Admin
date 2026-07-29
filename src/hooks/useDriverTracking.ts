import { useState, useEffect, useRef } from 'react';
import { subscribe, connect, send } from '@/lib/stompClient';
import type { DriverLocationUpdate } from '../types';

export type { DriverLocationUpdate };

const STOMP_TOPIC = '/topic/driver-locations';
const STOMP_SNAPSHOT_TOPIC = '/user/queue/driver-locations-snapshot';
const STOMP_SNAPSHOT_REQUEST = '/app/driver-locations/snapshot';

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocationUpdate[]>([]);
  const [connected, setConnected] = useState(false);
  const lastSeqRef = useRef<Map<string, number>>(new Map());
  const lastPositionRef = useRef<Map<string, { lat: number; lng: number }>>(new Map());
  const pendingUpdateRef = useRef<Map<string, DriverLocationUpdate>>(new Map());
  const updateScheduledRef = useRef<boolean>(false);

  const flushPendingUpdates = () => {
    if (pendingUpdateRef.current.size === 0) return;

    const pending = pendingUpdateRef.current;
    pendingUpdateRef.current = new Map();
    updateScheduledRef.current = false;

    setLocations(prev => {
      const next = new Map<string, DriverLocationUpdate>();
      prev.forEach(loc => next.set(loc.driverId, loc));

      pending.forEach((loc) => {
        next.set(loc.driverId, loc);
      });

      return Array.from(next.values());
    });
  };

  const scheduleUpdate = () => {
    if (updateScheduledRef.current) return;
    updateScheduledRef.current = true;
    requestAnimationFrame(flushPendingUpdates);
  };

  useEffect(() => {
    let cancelled = false;

    const unsubSnapshot = subscribe(STOMP_SNAPSHOT_TOPIC, (message) => {
      try {
        const batch: DriverLocationUpdate[] = JSON.parse(message.body);
        console.log('[useDriverTracking] Snapshot received:', batch.length, 'drivers');
        if (!cancelled && Array.isArray(batch)) {
          const mapped = batch.map(loc => ({
            driverId: loc.driverId,
            driverName: loc.driverName,
            photoUrl: loc.photoUrl,
            latitude: loc.latitude,
            longitude: loc.longitude,
            bearing: loc.bearing,
            speed: loc.speed,
            accuracy: loc.accuracy,
            recordedAt: loc.recordedAt,
            seq: loc.seq,
          }));
          setLocations(mapped);
          mapped.forEach(loc => {
            lastSeqRef.current.set(loc.driverId, loc.seq);
            lastPositionRef.current.set(loc.driverId, { lat: loc.latitude, lng: loc.longitude });
          });
        }
      } catch (e) {
        console.error('[useDriverTracking] Snapshot parse error:', e);
      }
    });

    const unsubLive = subscribe(STOMP_TOPIC, (message) => {
      try {
        const loc: DriverLocationUpdate = JSON.parse(message.body);
        if (cancelled) return;

        const lastSeq = lastSeqRef.current.get(loc.driverId) ?? 0;
        if (loc.seq <= lastSeq) {
          return;
        }

        const lastPos = lastPositionRef.current.get(loc.driverId);
        if (lastPos && Math.abs(lastPos.lat - loc.latitude) < 0.000001 && Math.abs(lastPos.lng - loc.longitude) < 0.000001) {
          lastSeqRef.current.set(loc.driverId, loc.seq);
          return;
        }

        lastSeqRef.current.set(loc.driverId, loc.seq);
        lastPositionRef.current.set(loc.driverId, { lat: loc.latitude, lng: loc.longitude });
        pendingUpdateRef.current.set(loc.driverId, loc);
        scheduleUpdate();
      } catch (e) {
        console.error('[useDriverTracking] Live parse error:', e);
      }
    });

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
