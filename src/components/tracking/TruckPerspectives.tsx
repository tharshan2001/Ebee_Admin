"use client";

import { Card } from "@/components/ui/card";
import { TruckMarker3D, type TruckPerspective } from "@/components/tracking/TruckMarker3D";

const VIEWS: { perspective: TruckPerspective; label: string }[] = [
  { perspective: "front", label: "Front" },
  { perspective: "side", label: "Side" },
  { perspective: "iso", label: "Isometric" },
];

export function TruckPerspectives({ size = 160 }: { size?: number }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {VIEWS.map(({ perspective, label }) => (
        <Card key={perspective} className="flex flex-col items-center gap-2 p-4">
          <TruckMarker3D perspective={perspective} size={size} />
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
        </Card>
      ))}
    </div>
  );
}
