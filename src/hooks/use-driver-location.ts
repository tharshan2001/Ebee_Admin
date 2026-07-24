"use client";

import { useCallback, useRef, useState } from "react";

export interface LocationFix {
  lat: number;
  lng: number;
  timestamp?: number;
}

export interface DriverLocationState {
  position: { lng: number; lat: number } | null;
  heading: number;
  speedKmh: number;
  path: [number, number][];
  lastUpdatedAt: number | null;
}

const MAX_TRAIL_POINTS = 200;

export function useDriverLocation() {
  const [state, setState] = useState<DriverLocationState>({
    position: null,
    heading: 0,
    speedKmh: 0,
    path: [],
    lastUpdatedAt: null,
  });

  const prevFix = useRef<{ lat: number; lng: number; t: number } | null>(null);

  const pushLocation = useCallback((fix: LocationFix) => {
    const t = fix.timestamp ?? Date.now();

    setState((prev) => {
      let heading = prev.heading;
      let speedKmh = prev.speedKmh;

      if (prevFix.current) {
        const dLat = fix.lat - prevFix.current.lat;
        const dLng = fix.lng - prevFix.current.lng;

        if (Math.abs(dLat) > 1e-9 || Math.abs(dLng) > 1e-9) {
          heading = (Math.atan2(dLng, dLat) * 180) / Math.PI;
          if (heading < 0) heading += 360;
        }

        const dtSec = Math.max(0.4, (t - prevFix.current.t) / 1000);
        const metersPerDeg = 111_320;
        const dx = dLng * metersPerDeg * Math.cos((fix.lat * Math.PI) / 180);
        const dz = dLat * metersPerDeg;
        const distMeters = Math.sqrt(dx * dx + dz * dz);
        speedKmh = (distMeters / dtSec) * 3.6;
      }
      prevFix.current = { lat: fix.lat, lng: fix.lng, t };

      const nextPath = [
        ...prev.path,
        [fix.lng, fix.lat] as [number, number],
      ].slice(-MAX_TRAIL_POINTS);

      return {
        position: { lng: fix.lng, lat: fix.lat },
        heading,
        speedKmh,
        path: nextPath,
        lastUpdatedAt: t,
      };
    });
  }, []);

  return { ...state, pushLocation };
}
