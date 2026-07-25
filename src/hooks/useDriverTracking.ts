import { useState, useEffect, useRef, useCallback } from 'react';
import { subscribe, connect } from '@/lib/stompClient';
import type { DriverLocation } from '../types';
import { trackingService } from '../services/trackingService';

const STOMP_TOPIC = '/topic/driver-locations';

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocation[]>([]);
  const [connected, setConnected] = useState(false);

  const fetchInitial = useCallback(async () => {
    try {
      const data = await trackingService.getActiveLocations();
      if (data.length > 0) {
        setLocations(data);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  useEffect(() => {
    let cancelled = false;

    connect().then(() => {
      if (cancelled) return;
      setConnected(true);
    }).catch((err) => {
      console.error('[useDriverTracking] Connect failed:', err);
    });

    const unsubscribe = subscribe(STOMP_TOPIC, (message) => {
      try {
        const loc: DriverLocation = JSON.parse(message.body);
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

    return () => {
      cancelled = true;
      unsubscribe();
      setConnected(false);
    };
  }, []);

  return { locations, connected };
}
