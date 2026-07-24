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
import { TruckMarker3D } from "@/components/ui/truck-marker-3d";
import { useDriverLocation, type LocationFix } from "@/hooks/use-driver-location";

interface DriverTrackerMapProps {
  driverName: string;
  wsUrl?: string;
  simulate?: boolean;
  initialCenter?: [number, number];
  zoom?: number;
}

function FollowTruck({ lng, lat }: { lng: number; lat: number }) {
  const { map, isLoaded } = useMap();
  const hasCentered = useRef(false);

  useEffect(() => {
    if (!isLoaded || !map) return;
    map.easeTo({
      center: [lng, lat],
      duration: hasCentered.current ? 900 : 0,
      zoom: hasCentered.current ? map.getZoom() : 15,
    });
    hasCentered.current = true;
  }, [map, isLoaded, lng, lat]);

  return null;
}

function useSimulatedFeed(active: boolean, onFix: (fix: LocationFix) => void) {
  useEffect(() => {
    if (!active) return;
    const baseLat = 6.9271;
    const baseLng = 79.8612;
    const N = 40;
    let i = 0;
    const tick = () => {
      const a = (i / N) * Math.PI * 2;
      const r = 0.003 + Math.sin(a * 3) * 0.0008;
      onFix({
        lat: baseLat + Math.sin(a) * r,
        lng: baseLng + Math.cos(a) * r * 1.4,
        timestamp: Date.now(),
      });
      i++;
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, [active, onFix]);
}

export function DriverTrackerMap({
  driverName,
  wsUrl,
  simulate = false,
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
            <FollowTruck lng={position.lng} lat={position.lat} />
            <MapMarker longitude={position.lng} latitude={position.lat}>
              <MarkerContent>
                <div
                  style={{
                    width: 128,
                    height: 128,
                    transform: `rotate(${heading}deg)`,
                    transition: 'transform 0.1s linear',
                  }}
                >
                  <TruckMarker3D size={128} />
                </div>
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

      <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium shadow backdrop-blur">
        <span
          className={`size-2 rounded-full ${isLive ? "bg-[#FF5A1F]" : "bg-muted-foreground"}`}
        />
        {isLive ? "Live" : "Offline"}
        {isLive && <Badge variant="secondary">{speedKmh.toFixed(0)} km/h</Badge>}
      </div>
    </Card>
  );
}
