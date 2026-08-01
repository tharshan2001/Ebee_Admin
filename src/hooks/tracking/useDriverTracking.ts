import { useState, useEffect, useRef } from 'react';
import { subscribe, connect, send } from '@/lib/websocket/stompClient';
import type { DriverLocationUpdate } from '../../types';

export type { DriverLocationUpdate };

const STOMP_TOPIC = '/topic/driver-locations';
const STOMP_SNAPSHOT_TOPIC = '/user/queue/driver-locations-snapshot';
const STOMP_SNAPSHOT_REQUEST = '/app/driver-locations/snapshot';

const THROTTLE_MS = 0;
const ACTIVE_THRESHOLD_MS = 30000;

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocationUpdate[]>([]);
  const [connected, setConnected] = useState(false);
  const lastSeqRef = useRef<Map<string, number>>(new Map());
  const lastUpdateTimeRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    let cancelled = false;

    const unsubSnapshot = subscribe(STOMP_SNAPSHOT_TOPIC, (message) => {
      try {
        const batch: DriverLocationUpdate[] = JSON.parse(message.body);
        console.log('[useDriverTracking] Snapshot received:', batch.length, 'drivers');
        if (!cancelled && Array.isArray(batch)) {
          const filtered = batch.filter(loc => {
            const age = Date.now() - new Date(loc.recordedAt).getTime();
            return age <= ACTIVE_THRESHOLD_MS;
          });
          const mapped = filtered
            .map(loc => ({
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
            lastUpdateTimeRef.current.set(loc.driverId, Date.now());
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

        const age = Date.now() - new Date(loc.recordedAt).getTime();
        if (age > ACTIVE_THRESHOLD_MS) {
          return;
        }

        const lastSeq = lastSeqRef.current.get(loc.driverId) ?? 0;
        if (loc.seq <= lastSeq) {
          return;
        }

        const lastTime = lastUpdateTimeRef.current.get(loc.driverId) ?? 0;
        if (Date.now() - lastTime < THROTTLE_MS) {
          return;
        }

        lastSeqRef.current.set(loc.driverId, loc.seq);
        lastUpdateTimeRef.current.set(loc.driverId, Date.now());

        setLocations(prev => {
          const existing = prev.findIndex(l => l.driverId === loc.driverId);
          if (existing >= 0) {
            const next = [...prev];
            next[existing] = {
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
            };
            return next;
          }
          return [...prev, {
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
          }];
        });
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
