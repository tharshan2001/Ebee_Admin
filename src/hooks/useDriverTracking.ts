import { useState, useEffect, useRef } from 'react';
import { subscribe, connect, send } from '@/lib/stompClient';
import type { DriverLocationPoint } from '../types';

const STOMP_TOPIC = '/topic/driver-locations';
const STOMP_SNAPSHOT_TOPIC = '/user/queue/driver-locations-snapshot';
const STOMP_SNAPSHOT_REQUEST = '/app/driver-locations/snapshot';

export interface DriverLocationUpdate {
  driverId: string;
  driverName: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  bearing: number | null;
  speed: number | null;
  recordedAt: string;
  photoUrl?: string;
  points?: DriverLocationPoint[];
  baseSeq?: number;
}

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocationUpdate[]>([]);
  const [connected, setConnected] = useState(false);
  const lastProcessedSeqRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    let cancelled = false;

    const unsubSnapshot = subscribe(STOMP_SNAPSHOT_TOPIC, (message) => {
      try {
        const batch: DriverLocationUpdate[] = JSON.parse(message.body);
        console.log('[useDriverTracking] Snapshot received:', batch.length, 'drivers');
        if (!cancelled && Array.isArray(batch)) {
          const initialLocations: DriverLocationUpdate[] = [];
          batch.forEach(loc => {
            if (loc.points && loc.points.length > 0) {
              const latest = loc.points[0];
              initialLocations.push({
                driverId: loc.driverId,
                driverName: loc.driverName,
                latitude: latest.latitude,
                longitude: latest.longitude,
                accuracy: latest.accuracy,
                bearing: latest.bearing ?? loc.bearing,
                speed: latest.speed ?? loc.speed,
                recordedAt: latest.timestamp,
                photoUrl: loc.photoUrl,
                points: loc.points,
                baseSeq: loc.baseSeq,
              });
              lastProcessedSeqRef.current.set(loc.driverId, loc.baseSeq ?? 0);
            } else {
              initialLocations.push(loc);
              lastProcessedSeqRef.current.set(loc.driverId, 0);
            }
          });
          setLocations(initialLocations);
        }
      } catch (e) {
        console.error('[useDriverTracking] Snapshot parse error:', e);
      }
    });

    const unsubLive = subscribe(STOMP_TOPIC, (message) => {
      try {
        const loc: DriverLocationUpdate = JSON.parse(message.body);
        if (cancelled) return;

        const lastSeq = lastProcessedSeqRef.current.get(loc.driverId) ?? 0;
        const messageSeq = loc.baseSeq ?? 0;

        if (messageSeq <= lastSeq) {
          console.log('[useDriverTracking] Skipping stale message for', loc.driverId, 'seq:', messageSeq, 'last:', lastSeq);
          return;
        }

        if (!loc.points || loc.points.length === 0) {
          setLocations(prev => {
            const existing = prev.findIndex(l => l.driverId === loc.driverId);
            if (existing >= 0) {
              const next = [...prev];
              next[existing] = loc;
              return next;
            }
            return [...prev, loc];
          });
          return;
        }

        const newPoints: DriverLocationPoint[] = [];
        for (const pt of loc.points) {
          if (pt.seq > lastSeq) {
            newPoints.push(pt);
          } else {
            break;
          }
        }

        if (newPoints.length === 0) {
          console.log('[useDriverTracking] No new points for', loc.driverId);
          return;
        }

        const latestPoint = newPoints[0];
        lastProcessedSeqRef.current.set(loc.driverId, messageSeq);

        const update: DriverLocationUpdate = {
          driverId: loc.driverId,
          driverName: loc.driverName,
          latitude: latestPoint.latitude,
          longitude: latestPoint.longitude,
          accuracy: latestPoint.accuracy,
          bearing: latestPoint.bearing ?? loc.bearing,
          speed: latestPoint.speed ?? loc.speed,
          recordedAt: latestPoint.timestamp,
          photoUrl: loc.photoUrl,
          points: newPoints,
          baseSeq: messageSeq,
        };

        console.log('[useDriverTracking] New points for', loc.driverId, ':', newPoints.length, 'new seq:', messageSeq);

        setLocations(prev => {
          const existing = prev.findIndex(l => l.driverId === loc.driverId);
          if (existing >= 0) {
            const next = [...prev];
            const existingPoints = next[existing].points ?? [];
            next[existing] = {
              ...update,
              points: [...existingPoints.slice(0, -newPoints.length), ...newPoints].slice(-20),
            };
            return next;
          }
          return [...prev, update];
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
