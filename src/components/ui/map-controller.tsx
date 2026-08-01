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
  const lastBearingRef = useRef<number | null>(null);

  const shortestAngleDiff = (from: number, to: number): number => {
    let diff = to - from;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    return diff;
  };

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
      lastBearingRef.current = driverHeading ?? 0;
      map.easeTo({
        center: [driverLng, driverLat],
        bearing: view === "chase" ? (driverHeading ?? 0) : 0,
        pitch: view === "chase" ? 65 : 0,
        duration: 1000,
        easing: (t) => t * (2 - t),
        essential: true,
      });
    } else {
      const lastBearing = lastBearingRef.current ?? (driverHeading ?? 0);
      const targetBearing = driverHeading ?? 0;
      const bearingDiff = shortestAngleDiff(lastBearing, targetBearing);
      const newBearing = lastBearing + bearingDiff * 0.25;
      lastBearingRef.current = newBearing;

      map.easeTo({
        center: [driverLng, driverLat],
        bearing: view === "chase" ? newBearing : 0,
        duration: 4000,
        easing: (t) => t,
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
    <div className={cn("absolute top-3 right-3 z-10", className)}>
      <div className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/40 backdrop-blur-md border border-white/20 shadow-sm">
        <Button
          size="sm"
          variant={view === "chase" ? "default" : "outline"}
          onClick={() => handleViewChange("chase")}
        >
          <Navigation className="mr-1.5 size-4" />
          Chase
        </Button>
        <Button
          size="sm"
          variant={view === "top" ? "default" : "outline"}
          onClick={() => handleViewChange("top")}
        >
          <Mountain className="mr-1.5 size-4" />
          Top
        </Button>
      </div>
    </div>
  );
}
