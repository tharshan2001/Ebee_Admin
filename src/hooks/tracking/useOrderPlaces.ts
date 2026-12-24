import { useEffect, useMemo, useState } from 'react';
import { findTown, type LngLat } from '@/lib/towns';
import type { TripOrderMarker } from '@/types';

/** Orders at one point on the map. */
export interface OrderPlace {
  key: string;
  at: LngLat;
  orders: TripOrderMarker[];
  /** Set when only the town is known: the marker stands in the middle of it. */
  town?: string;
}

const townKey = (order: TripOrderMarker) => `${order.city}|${order.district ?? ''}`;

/**
 * Where to mark each order. One with a saved spot (the customer's pin, or where the driver handed it
 * over) gets its own; the rest still to deliver are gathered at their town.
 */
export function useOrderPlaces(orders: TripOrderMarker[] | null): OrderPlace[] {
  const [towns, setTowns] = useState<Record<string, LngLat | null>>({});

  const unplaced = useMemo(
    () => (orders ?? []).filter(o => o.latitude == null && o.city && o.deliveryStatus !== 'DELIVERED'),
    [orders],
  );

  useEffect(() => {
    let cancelled = false;
    const wanted = new Map(unplaced.map(o => [townKey(o), o]));
    Promise.all([...wanted].map(async ([key, o]) => [key, await findTown(o.city, o.district)] as const))
      .then(found => { if (!cancelled) setTowns(Object.fromEntries(found)); })
      .catch(err => console.error('[useOrderPlaces] Town lookup failed:', err));
    return () => { cancelled = true; };
  }, [unplaced]);

  return useMemo(() => {
    const spots: OrderPlace[] = (orders ?? []).flatMap(o =>
      o.latitude != null && o.longitude != null ? [{ key: o.orderId, at: [o.longitude, o.latitude], orders: [o] }] : []);
    const byTown = new Map<string, OrderPlace>();
    for (const order of unplaced) {
      const key = townKey(order);
      const at = towns[key];
      if (!at) continue;
      const place = byTown.get(key);
      if (place) place.orders.push(order);
      else byTown.set(key, { key, at, orders: [order], town: order.city });
    }
    return [...spots, ...byTown.values()];
  }, [orders, unplaced, towns]);
}
