import { useCallback, useEffect, useState } from 'react';
import { useStompFeed } from '@/hooks/useStompFeed';
import { useDeliveryFeed } from '@/hooks/useDeliveryFeed';
import { tripService } from '@/services/tripService';
import type { TripOrderMarker } from '@/types';

interface Loaded {
  driverId: string;
  orders: TripOrderMarker[];
}

const parseOrders = (body: string): { driverId: string; orderMarkers: TripOrderMarker[] } => JSON.parse(body);

/** The picked driver's orders on their running trip, kept up to date. Null while loading. */
export function useTripOrderMarkers(driverId: string | null) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!driverId) return;
    let cancelled = false;
    tripService.getActiveTripOrderMarkers(driverId)
      .then(orders => { if (!cancelled) setLoaded({ driverId, orders }); })
      .catch(err => console.error('[useTripOrderMarkers] Load failed:', err));
    return () => { cancelled = true; };
  }, [driverId, version]);

  useStompFeed(`/topic/trip-orders/${driverId}`, parseOrders, useCallback((message) => {
    setLoaded({ driverId: message.driverId, orders: message.orderMarkers ?? [] });
  }, []));
  // A delivery or a failed attempt changes what is left.
  useDeliveryFeed(useCallback(() => setVersion(v => v + 1), []));

  return loaded && loaded.driverId === driverId ? loaded.orders : null;
}
