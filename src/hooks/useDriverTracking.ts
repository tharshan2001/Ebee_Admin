import { useState, useEffect, useCallback, useRef } from 'react';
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
}

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocationUpdate[]>([]);
  const [connected, setConnected] = useState(false);
  const [histories, setHistories] = useState<Map<string, DriverLocationPoint[]>>(new Map());
  const pendingPointsRef = useRef<Map<string, { points: DriverLocationPoint[]; driverName: string; photoUrl?: string }>>(new Map());

  useEffect(() => {
    let cancelled = false;

    const unsubSnapshot = subscribe(STOMP_SNAPSHOT_TOPIC, (message) => {
      try {
        const batch: DriverLocationUpdate[] = JSON.parse(message.body);
        console.log('[useDriverTracking] Snapshot received:', batch.length, 'drivers');
        if (!cancelled && Array.isArray(batch)) {
          setLocations(batch.map(loc => ({
            driverId: loc.driverId,
            driverName: loc.driverName,
            latitude: loc.latitude,
            longitude: loc.longitude,
            accuracy: loc.accuracy,
            bearing: loc.bearing,
            speed: loc.speed,
            recordedAt: loc.recordedAt,
            photoUrl: loc.photoUrl,
            points: loc.points,
          })));
        }
      } catch (e) {
        console.error('[useDriverTracking] Snapshot parse error:', e);
      }
    });

    const unsubLive = subscribe(STOMP_TOPIC, (message) => {
      try {
        const loc: DriverLocationUpdate = JSON.parse(message.body);
        if (cancelled) return;

        const latestPoint: DriverLocationPoint | null = loc.points && loc.points.length > 0 ? loc.points[0] : null;

        if (loc.points && loc.points.length > 0) {
          pendingPointsRef.current.set(loc.driverId, {
            points: loc.points,
            driverName: loc.driverName,
            photoUrl: loc.photoUrl,
          });

          const historyPoints = loc.points;

          const existingPoints = histories.get(loc.driverId) ?? [];
          const mergedPoints = historyPoints.slice(0, 20);

          setHistories(prev => {
            const next = new Map(prev);
            next.set(loc.driverId, mergedPoints);
            return next;
          });

          const update: DriverLocationUpdate = {
            driverId: loc.driverId,
            driverName: loc.driverName,
            latitude: latestPoint!.latitude,
            longitude: latestPoint!.longitude,
            accuracy: latestPoint!.accuracy,
            bearing: latestPoint!.bearing ?? loc.bearing,
            speed: latestPoint!.speed ?? loc.speed,
            recordedAt: latestPoint!.timestamp ?? loc.recordedAt,
            photoUrl: loc.photoUrl,
            points: mergedPoints,
          };

          setLocations(prev => {
            const existing = prev.findIndex(l => l.driverId === loc.driverId);
            if (existing >= 0) {
              const next = [...prev];
              next[existing] = update;
              return next;
            }
            return [...prev, update];
          });
        } else {
          setLocations(prev => {
            const existing = prev.findIndex(l => l.driverId === loc.driverId);
            if (existing >= 0) {
              const next = [...prev];
              next[existing] = {
                driverId: loc.driverId,
                driverName: loc.driverName,
                latitude: loc.latitude,
                longitude: loc.longitude,
                accuracy: loc.accuracy,
                bearing: loc.bearing,
                speed: loc.speed,
                recordedAt: loc.recordedAt,
                photoUrl: loc.photoUrl,
              };
              return next;
            }
            return [...prev, {
              driverId: loc.driverId,
              driverName: loc.driverName,
              latitude: loc.latitude,
              longitude: loc.longitude,
              accuracy: loc.accuracy,
              bearing: loc.bearing,
              speed: loc.speed,
              recordedAt: loc.recordedAt,
              photoUrl: loc.photoUrl,
            }];
          });
        }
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

  const getLocationHistory = useCallback((driverId: string): DriverLocationPoint[] => {
    return histories.get(driverId) ?? [];
  }, [histories]);

  const flushHistoryForDriver = useCallback((driverId: string): DriverLocationPoint[] => {
    const history = pendingPointsRef.current.get(driverId);
    if (history) {
      pendingPointsRef.current.delete(driverId);
      return history.points;
    }
    return histories.get(driverId) ?? [];
  }, [histories]);

  return { locations, connected, getLocationHistory, flushHistoryForDriver };
}
