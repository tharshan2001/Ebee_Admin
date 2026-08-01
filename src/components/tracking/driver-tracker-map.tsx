"use client";

import { useEffect, useRef } from "react";
import {
  Map,
  MapControls,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MapRoute,
  useMap,
} from "@/components/ui/map";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TruckMarker3D } from "@/components/tracking/TruckMarker3D";
import { useDriverLocation, type LocationFix } from "@/hooks/use-driver-location";

interface DriverTrackerMapProps {
  driverName: string;
  wsUrl?: string;
  simulate?: boolean;
  initialCenter?: [number, number];
  zoom?: number;
}

function FollowTruck({ lng, lat, heading }: { lng: number; lat: number; heading: number }) {
  const { map, isLoaded } = useMap();
  const hasCentered = useRef(false);

  useEffect(() => {
    if (!isLoaded || !map) return;
    map.easeTo({
      center: [lng, lat],
      bearing: -heading,
      pitch: 60,
      duration: hasCentered.current ? 500 : 0,
      zoom: hasCentered.current ? map.getZoom() : 16,
    });
    hasCentered.current = true;
  }, [map, isLoaded, lng, lat, heading]);

  return null;
}

function useSimulatedFeed(active: boolean, onFix: (fix: LocationFix) => void) {
  const onFixRef = useRef(onFix);
  onFixRef.current = onFix;

  useEffect(() => {
    if (!active) return;

    const route = [
      { lat: 6.9271, lng: 79.8612 },
      { lat: 6.9280, lng: 79.8620 },
      { lat: 6.9295, lng: 79.8635 },
      { lat: 6.9310, lng: 79.8650 },
      { lat: 6.9320, lng: 79.8665 },
      { lat: 6.9325, lng: 79.8680 },
      { lat: 6.9320, lng: 79.8695 },
      { lat: 6.9310, lng: 79.8710 },
      { lat: 6.9295, lng: 79.8720 },
      { lat: 6.9280, lng: 79.8725 },
      { lat: 6.9265, lng: 79.8720 },
      { lat: 6.9250, lng: 79.8710 },
      { lat: 6.9240, lng: 79.8695 },
      { lat: 6.9235, lng: 79.8680 },
      { lat: 6.9240, lng: 79.8665 },
      { lat: 6.9250, lng: 79.8650 },
      { lat: 6.9260, lng: 79.8635 },
    ];

    let routeIndex = 0;
    let progress = 0;
    const segmentDuration = 3000;
    let lastTime = Date.now();

    const tick = () => {
      const now = Date.now();
      const dt = now - lastTime;
      lastTime = now;

      progress += dt / segmentDuration;

      if (progress >= 1) {
        progress = 0;
        routeIndex = (routeIndex + 1) % route.length;
      }

      const from = route[routeIndex];
      const to = route[(routeIndex + 1) % route.length];

      const lat = from.lat + (to.lat - from.lat) * progress;
      const lng = from.lng + (to.lng - from.lng) * progress;

      const dLat = to.lat - from.lat;
      const dLng = to.lng - from.lng;
      const distance = Math.sqrt(dLat * dLat + dLng * dLng);
      const speedKmh = (distance * 111320 * 3600) / segmentDuration;

      onFixRef.current({
        lat,
        lng,
        timestamp: now,
      });
    };

    const intervalId = setInterval(tick, 500);
    tick();

    return () => clearInterval(intervalId);
  }, [active]);
}

export function DriverTrackerMap({
  driverName,
  wsUrl,
  simulate = true,
  initialCenter = [79.8612, 6.9271],
  zoom = 15,
}: DriverTrackerMapProps) {
  const { position, heading, speedKmh, path, lastUpdatedAt, pushLocation } =
    useDriverLocation();

  useEffect(() => {
    if (!wsUrl || simulate) return;
    const socket = new WebSocket(wsUrl);
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data) as LocationFix;
      pushLocation(data);
    };
    return () => socket.close();
  }, [wsUrl, simulate, pushLocation]);

  useSimulatedFeed(simulate && !wsUrl, pushLocation);

  const isLive = lastUpdatedAt !== null && Date.now() - lastUpdatedAt < 30_000; // eslint-disable-line react-hooks/purity

  return (
    <Card className="relative h-[520px] w-full overflow-hidden p-0">
      <Map center={position ? [position.lng, position.lat] : initialCenter} zoom={zoom}>
        <MapControls position="top-right" showZoom showCompass />

        {path.length > 1 && (
          <MapRoute coordinates={path} color="#FF5A1F" width={3} opacity={0.7} />
        )}

        {position && (
          <>
            <FollowTruck lng={position.lng} lat={position.lat} heading={heading} />
            <MapMarker longitude={position.lng} latitude={position.lat}>
              <MarkerContent>
                <TruckMarker3D size={64} perspective="back" />
              </MarkerContent>
              <MarkerPopup>
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-foreground">{driverName}</p>
                  <p className="text-muted-foreground">
                    {speedKmh.toFixed(0)} km/h · {position.lat.toFixed(5)},{" "}
                    {position.lng.toFixed(5)}
                  </p>
                </div>
              </MarkerPopup>
            </MapMarker>
          </>
        )}
      </Map>

      <div className="absolute top-3 left-3 flex flex-col gap-1 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium shadow backdrop-blur">
        <div className="flex items-center gap-2">
          <span
            className={`size-2 rounded-full ${isLive ? "bg-[#FF5A1F]" : "bg-muted-foreground"}`}
          />
          {isLive ? "Live" : "Offline"}
          {isLive && <Badge variant="secondary">{speedKmh.toFixed(0)} km/h</Badge>}
        </div>
        <div className="font-mono text-[10px] text-muted-foreground">
          H: {heading.toFixed(0)}°
        </div>
      </div>
    </Card>
  );
}
