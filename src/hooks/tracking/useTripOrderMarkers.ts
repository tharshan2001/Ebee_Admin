import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStompFeed } from '@/hooks/useStompFeed';
import { useDeliveryFeed } from '@/hooks/useDeliveryFeed';
import { geocodeAddress, type Pin } from '@/lib/geocoding';
import { tripService } from '@/services/tripService';
import type { TripOrderMarker } from '@/types';

export interface Stop {
  order: TripOrderMarker;
  /** Undefined while the address is being looked up, null if it cannot be placed. */
  pin: Pin | null | undefined;
}

interface Loaded {
  driverId: string;
  orders: TripOrderMarker[];
}

const parseOrders = (body: string): { driverId: string; orderMarkers: TripOrderMarker[] } => JSON.parse(body);

/** The picked driver's orders on their running trip, kept up to date. */
export function useTripOrderMarkers(driverId: string | null) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [pins, setPins] = useState<Record<string, Pin | null>>({});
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

  const orders = loaded && loaded.driverId === driverId ? loaded.orders : null;

  useEffect(() => {
    let cancelled = false;
    orders?.forEach(order => {
      geocodeAddress(order.formattedAddress).then(pin => {
        if (!cancelled) setPins(prev => ({ ...prev, [order.formattedAddress]: pin }));
      });
    });
    return () => { cancelled = true; };
  }, [orders]);

  const stops = useMemo(
    (): Stop[] | null => orders?.map(order => ({ order, pin: pins[order.formattedAddress] })) ?? null,
    [orders, pins],
  );

  return stops;
}
