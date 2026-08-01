import { useState, useEffect, useRef, useCallback } from 'react';
import { subscribe, connect, send } from '@/lib/websocket/stompClient';
import { geocodeAddress, FALLBACK_COORDS } from '@/lib/geocoding';
import { tripService } from '@/services/tripService';
import type { TripOrderMarker } from '../../types';

export interface GeocodedMarker {
  marker: TripOrderMarker;
  coords: [number, number];
  geocoded: boolean;
}

const STOMP_TOPIC_PREFIX = '/topic/trip-orders/';

export function useTripOrderMarkers(driverId: string | null) {
  const [orderMarkers, setOrderMarkers] = useState<TripOrderMarker[]>([]);
  const [geocodedMarkers, setGeocodedMarkers] = useState<GeocodedMarker[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const driverIdRef = useRef(driverId);
  const pendingGeocodeRef = useRef<Set<string>>(new Set());
  const activeGeocodeRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    driverIdRef.current = driverId;
  }, [driverId]);

  const geocodeAndSetMarkers = useCallback(async (markers: TripOrderMarker[]) => {
    setOrderMarkers(markers);
    // Show markers immediately at fallback coords so they appear on map without waiting for geocoding
    const initial: GeocodedMarker[] = markers.map(m => ({
      marker: m,
      coords: FALLBACK_COORDS,
      geocoded: false,
    }));
    setGeocodedMarkers(initial);

    for (const m of markers) {
      if (pendingGeocodeRef.current.has(m.orderId) || activeGeocodeRef.current.has(m.orderId)) continue;
      pendingGeocodeRef.current.add(m.orderId);
      const query = [m.street, m.district, m.country].filter(Boolean).join(', ');
      console.log('[useTripOrderMarkers] Geocoding:', query);
      geocodeAddress(query).then(coords => {
        console.log('[useTripOrderMarkers] Geocoded:', query, '->', coords);
        if (driverIdRef.current !== driverId) return;
        activeGeocodeRef.current.add(m.orderId);
        setGeocodedMarkers(prev => {
          const idx = prev.findIndex(g => g.marker.orderId === m.orderId);
          if (idx < 0) return prev;
          const next = [...prev];
          next[idx] = { ...next[idx], coords: coords ?? FALLBACK_COORDS, geocoded: true };
          return next;
        });
      }).finally(() => {
        pendingGeocodeRef.current.delete(m.orderId);
        activeGeocodeRef.current.delete(m.orderId);
      });
    }
  }, [driverId]);

  useEffect(() => {
    if (!driverId) {
      setOrderMarkers([]);
      setGeocodedMarkers([]);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    tripService.getActiveTripOrderMarkers(driverId)
      .then(data => {
        if (cancelled) return;
        geocodeAndSetMarkers(data);
        setLoading(false);
      })
      .catch(err => {
        if (cancelled) return;
        setError(err?.message ?? 'Failed to load order markers');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [driverId, geocodeAndSetMarkers]);

  useEffect(() => {
    if (!driverId) return;

    let cancelled = false;
    const topic = `${STOMP_TOPIC_PREFIX}${driverId}`;

    const unsub = subscribe(topic, (message) => {
      try {
        const payload: {
          tripId: string;
          driverId: string;
          orderMarkers: TripOrderMarker[];
        } = JSON.parse(message.body);
        if (cancelled || payload.driverId !== driverIdRef.current) return;
        geocodeAndSetMarkers(payload.orderMarkers ?? []);
      } catch (e) {
        console.error('[useTripOrderMarkers] STOMP parse error:', e);
      }
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [driverId, geocodeAndSetMarkers]);

  return {
    orderMarkers,
    geocodedMarkers,
    loading,
    error,
    geocodedCount: geocodedMarkers.filter(m => m.geocoded).length,
    totalCount: orderMarkers.length,
  };
}
