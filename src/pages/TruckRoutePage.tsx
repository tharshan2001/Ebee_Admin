import { TruckRouteDemo } from "@/components/ui/truck-route-demo";

export default function TruckRoutePage() {
  return (
    <div className="h-full overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Driver Route Demo</h1>
        <p className="text-muted-foreground mt-1">
          3D truck simulation on a test route — demonstrates real-time GPS tracking, heading interpolation, and camera modes.
        </p>
      </div>
      <TruckRouteDemo />
    </div>
  );
}
