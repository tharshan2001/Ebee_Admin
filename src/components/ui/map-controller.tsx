"use client";

import { useEffect, useState, useRef } from "react";
import { useMap } from "./map";
import { Button } from "./button";
import { Mountain, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";

type ViewMode = "chase" | "top";

interface MapControllerProps {
  className?: string;
  onViewChange?: (view: ViewMode) => void;
  currentView?: ViewMode;
  driverLat?: number | null;
  driverLng?: number | null;
  driverHeading?: number | null;
}

export function MapController({
  className,
  onViewChange,
  currentView,
  driverLat,
  driverLng,
  driverHeading,
}: MapControllerProps) {
  const { map, isLoaded } = useMap();
  const [view, setView] = useState<ViewMode>(currentView ?? "chase");
  const lastTargetRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!map || !isLoaded) return;

    if (view === "chase") {
      map.easeTo({
        pitch: 65,
        zoom: 17,
        duration: 1000,
        easing: (t) => t * (2 - t),
      });
    } else {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        zoom: 14,
        duration: 1000,
        easing: (t) => t * (2 - t),
      });
    }
  }, [map, isLoaded, view]);

  useEffect(() => {
    if (!map || !isLoaded || driverLat == null || driverLng == null) {
      return;
    }

    const target = { lat: driverLat, lng: driverLng };
    const last = lastTargetRef.current;
    const isNewTarget = last === null;
    lastTargetRef.current = target;

    if (isNewTarget) {
      map.easeTo({
        center: [driverLng, driverLat],
        bearing: view === "chase" ? (driverHeading ?? 0) : 0,
        pitch: view === "chase" ? 65 : 0,
        duration: 1000,
        easing: (t) => t * (2 - t),
        essential: true,
      });
    } else {
      const dx = (target.lat - last.lat) * 111320;
      const dy = (target.lng - last.lng) * 111320 * Math.cos(last.lat * Math.PI / 180);
      const dist = Math.sqrt(dx * dx + dy * dy);

      const duration = Math.min(3000, Math.max(800, dist * 50));

      map.easeTo({
        center: [driverLng, driverLat],
        bearing: view === "chase" ? (driverHeading ?? 0) : 0,
        pitch: view === "chase" ? 65 : 0,
        duration,
        easing: (t) => t * (2 - t),
        essential: false,
      });
    }
  }, [map, isLoaded, view, driverLat, driverLng, driverHeading]);

  const handleViewChange = (newView: ViewMode) => {
    setView(newView);
    onViewChange?.(newView);
  };

  if (!isLoaded) return null;

  return (
    <div className={cn("absolute top-3 left-3 right-3 z-10", className)}>
      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/70 backdrop-blur-md border border-white/20 shadow-sm">
        <Button
          size="sm"
          variant={view === "chase" ? "default" : "secondary"}
          onClick={() => handleViewChange("chase")}
        >
          <Navigation className="mr-1.5 size-4" />
          Chase
        </Button>
        <Button
          size="sm"
          variant={view === "top" ? "default" : "secondary"}
          onClick={() => handleViewChange("top")}
        >
          <Mountain className="mr-1.5 size-4" />
          Top
        </Button>
      </div>
    </div>
  );
}
