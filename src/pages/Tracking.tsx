import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking, type DriverLocationUpdate } from '@/hooks/useDriverTracking';
import { cn } from '@/lib/utils';
import {
  Map,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MapControls,
  useMap,
  type MapRef,
} from '@/components/ui/map';
import { TruckMarker3D } from '@/components/ui/truck-marker-3d';

const MIN_MOVEMENT_THRESHOLD = 0.00001;
const MIN_ANIM_DURATION = 100;
const MAX_ANIM_DURATION = 400;
const MAX_COORD_BUFFER = 10;
const POSITION_SMOOTHING = 0.15;

function calculateBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;

  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);

  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return (bearing + 360) % 360;
}

interface CoordLeg {
  targetLat: number;
  targetLng: number;
  targetHeading: number;
  duration: number;
}

interface VehicleState {
  driverId: string;
  driverName: string;
  currentLat: number;
  currentLng: number;
  currentHeading: number;
  smoothedLat: number;
  smoothedLng: number;
  smoothedHeading: number;
  legStartTime: number;
  legStartLat: number;
  legStartLng: number;
  legStartHeading: number;
  currentLeg: CoordLeg | null;
  coordBuffer: CoordLeg[];
  lastUpdateTime: number;
  recordedAt?: string;
  photoUrl?: string;
  speed: number | null;
  accuracy: number | null;
}

function useVehicleAnimation(
  locations: DriverLocationUpdate[]
) {
  const vehicleStatesRef = useRef<globalThis.Map<string, VehicleState>>(new globalThis.Map());
  const [renderedStates, setRenderedStates] = useState<globalThis.Map<string, VehicleState>>(new globalThis.Map());
  const lastGpsUpdateRef = useRef<globalThis.Map<string, number>>(new globalThis.Map());

  useEffect(() => {
    const now = performance.now();

    locations.forEach((loc) => {
      const existing = vehicleStatesRef.current.get(loc.driverId);

      const baseLat = existing?.legStartLat ?? loc.latitude;
      const baseLng = existing?.legStartLng ?? loc.longitude;
      const movement = Math.hypot(loc.latitude - baseLat, loc.longitude - baseLng);

      if (existing) {
        if (movement > MIN_MOVEMENT_THRESHOLD) {
          const lastTime = lastGpsUpdateRef.current.get(loc.driverId) ?? now;
          const timeDelta = Math.max(now - lastTime, 50);
          const duration = Math.min(Math.max(timeDelta, MIN_ANIM_DURATION), MAX_ANIM_DURATION);

          const newHeading = loc.bearing ?? calculateBearing(baseLat, baseLng, loc.latitude, loc.longitude);

          const newLeg: CoordLeg = {
            targetLat: loc.latitude,
            targetLng: loc.longitude,
            targetHeading: newHeading,
            duration,
          };

          if (existing.currentLeg === null) {
            existing.legStartTime = now;
            existing.legStartLat = baseLat;
            existing.legStartLng = baseLng;
            existing.legStartHeading = existing.currentHeading;
            existing.currentLeg = newLeg;
          } else {
            if (existing.coordBuffer.length < MAX_COORD_BUFFER - 1) {
              existing.coordBuffer.push(newLeg);
            }
          }

          lastGpsUpdateRef.current.set(loc.driverId, now);
          existing.speed = loc.speed;
          existing.accuracy = loc.accuracy ?? existing.accuracy;
          existing.recordedAt = loc.recordedAt;
          existing.lastUpdateTime = now;
        }

        if (loc.points && loc.points.length > 1 && existing.coordBuffer.length < MAX_COORD_BUFFER) {
          for (let i = 1; i < loc.points.length && existing.coordBuffer.length < MAX_COORD_BUFFER; i++) {
            const pt = loc.points[i];
            const prevPt = loc.points[i - 1];
            const ptTime = new Date(pt.timestamp).getTime();
            const prevTime = new Date(prevPt.timestamp).getTime();
            const timeDelta = Math.max(prevTime - ptTime, 50);
            const duration = Math.min(Math.max(timeDelta, MIN_ANIM_DURATION), MAX_ANIM_DURATION);
            const ptHeading = pt.bearing ?? calculateBearing(prevPt.latitude, prevPt.longitude, pt.latitude, pt.longitude);

            existing.coordBuffer.push({
              targetLat: pt.latitude,
              targetLng: pt.longitude,
              targetHeading: ptHeading,
              duration,
            });
          }
        }
      } else {
        const initialLegs: CoordLeg[] = [];

        if (loc.points && loc.points.length > 1) {
          for (let i = 1; i < loc.points.length; i++) {
            const pt = loc.points[i];
            const prevPt = loc.points[i - 1];
            const ptTime = new Date(pt.timestamp).getTime();
            const prevTime = new Date(prevPt.timestamp).getTime();
            const timeDelta = Math.max(prevTime - ptTime, 50);
            const duration = Math.min(Math.max(timeDelta, MIN_ANIM_DURATION), MAX_ANIM_DURATION);
            const ptHeading = pt.bearing ?? calculateBearing(prevPt.latitude, prevPt.longitude, pt.latitude, pt.longitude);

            initialLegs.push({
              targetLat: pt.latitude,
              targetLng: pt.longitude,
              targetHeading: ptHeading,
              duration,
            });
          }
        }

        const firstPt = loc.points?.[0];
        const secondPt = loc.points?.[1];
        const firstTime = firstPt ? new Date(firstPt.timestamp).getTime() : now;
        const secondTime = secondPt ? new Date(secondPt.timestamp).getTime() : firstTime - 500;
        const timeDelta = loc.points && loc.points.length > 1
          ? Math.max(secondTime - firstTime, 50)
          : MIN_ANIM_DURATION;
        const duration = Math.min(Math.max(timeDelta, MIN_ANIM_DURATION), MAX_ANIM_DURATION);

        vehicleStatesRef.current.set(loc.driverId, {
          driverId: loc.driverId,
          driverName: loc.driverName,
          currentLat: loc.latitude,
          currentLng: loc.longitude,
          currentHeading: loc.bearing ?? 0,
          smoothedLat: loc.latitude,
          smoothedLng: loc.longitude,
          smoothedHeading: loc.bearing ?? 0,
          legStartTime: now,
          legStartLat: loc.latitude,
          legStartLng: loc.longitude,
          legStartHeading: loc.bearing ?? 0,
          currentLeg: null,
          coordBuffer: initialLegs.slice(0, MAX_COORD_BUFFER - 1),
          lastUpdateTime: now,
          recordedAt: loc.recordedAt,
          photoUrl: loc.photoUrl,
          speed: loc.speed,
          accuracy: loc.accuracy ?? null,
        });
        lastGpsUpdateRef.current.set(loc.driverId, now);
      }
    });

    const removeIds = Array.from(vehicleStatesRef.current.keys()).filter(
      (id) => !locations.find((l) => l.driverId === id)
    );
    removeIds.forEach((id) => {
      vehicleStatesRef.current.delete(id);
      lastGpsUpdateRef.current.delete(id);
    });

    setRenderedStates(new globalThis.Map(vehicleStatesRef.current));
  }, [locations]);

  useEffect(() => {
    let rafId: number;

    const animate = () => {
      const now = performance.now();

      vehicleStatesRef.current.forEach((state) => {
        if (state.currentLeg === null) return;

        const leg = state.currentLeg;
        const elapsed = now - state.legStartTime;
        const progress = Math.min(elapsed / leg.duration, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        state.currentLat = state.legStartLat + (leg.targetLat - state.legStartLat) * easedProgress;
        state.currentLng = state.legStartLng + (leg.targetLng - state.legStartLng) * easedProgress;

        const headingDiff = ((leg.targetHeading - state.legStartHeading + 540) % 360) - 180;
        state.currentHeading = (state.legStartHeading + headingDiff * easedProgress + 360) % 360;

        if (progress >= 1) {
          state.currentLat = leg.targetLat;
          state.currentLng = leg.targetLng;
          state.currentHeading = leg.targetHeading;

          const nextLeg = state.coordBuffer.shift() ?? null;
          if (nextLeg) {
            state.legStartTime = now;
            state.legStartLat = state.currentLat;
            state.legStartLng = state.currentLng;
            state.legStartHeading = state.currentHeading;
            state.currentLeg = nextLeg;
          } else {
            state.currentLeg = null;
          }
        }

        state.smoothedLat += (state.currentLat - state.smoothedLat) * POSITION_SMOOTHING;
        state.smoothedLng += (state.currentLng - state.smoothedLng) * POSITION_SMOOTHING;
        let headingDelta = state.currentHeading - state.smoothedHeading;
        if (headingDelta > 180) headingDelta -= 360;
        if (headingDelta < -180) headingDelta += 360;
        state.smoothedHeading = (state.smoothedHeading + headingDelta * POSITION_SMOOTHING + 360) % 360;
      });

      setRenderedStates(new globalThis.Map(vehicleStatesRef.current));
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  return renderedStates;
}

const TILE_STYLES = {
  default: undefined,
  openstreetmap: 'https://tiles.openfreemap.org/styles/bright',
  openstreetmap3d: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

type TileStyle = keyof typeof TILE_STYLES;

type ViewMode = 'chase3d' | 'top';

const VIEW_MODE_OPTIONS: { value: ViewMode; label: string; description: string }[] = [
  { value: 'chase3d', label: 'Chase (3D)', description: 'OpenStreetMap 3D — follows behind the selected driver with bearing lock' },
  { value: 'top', label: 'Top (2D)', description: 'OpenStreetMap — bird\'s eye view, north-up' },
];

const SRI_LANKA_CENTER: [number, number] = [79.8612, 6.9271];
const DEFAULT_ZOOM = 12;

function hashToHue(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return ((hash % 360) + 360) % 360;
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

type CameraMode = 'top' | 'chase';

const TOP_VIEW_CONFIG = { pitch: 0, bearing: 0, zoom: 14 };
const CHASE_VIEW_CONFIG = { pitch: 65, zoom: 17, followBearing: false };

function CameraController({
  flyTarget,
  cameraMode,
  selectedDriverId,
  selectedDriverLat,
  selectedDriverLng,
  selectedDriverHeading,
}: {
  flyTarget: { latitude: number; longitude: number } | null;
  cameraMode: CameraMode;
  selectedDriverId: string | null;
  selectedDriverLat: number | null;
  selectedDriverLng: number | null;
  selectedDriverHeading: number | null;
}) {
  const { map, isLoaded } = useMap();
  const lastPositionRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!map || !isLoaded || cameraMode !== 'top') return;

    if (flyTarget) {
      map.easeTo({
        center: [flyTarget.longitude, flyTarget.latitude],
        zoom: TOP_VIEW_CONFIG.zoom,
        pitch: TOP_VIEW_CONFIG.pitch,
        bearing: TOP_VIEW_CONFIG.bearing,
        duration: 600,
        essential: true,
      });
    } else {
      const current = { bearing: map.getBearing(), pitch: map.getPitch() };
      if (
        Math.abs(current.pitch - TOP_VIEW_CONFIG.pitch) > 1 ||
        Math.abs(current.bearing - TOP_VIEW_CONFIG.bearing) > 1
      ) {
        map.easeTo({
          pitch: TOP_VIEW_CONFIG.pitch,
          bearing: TOP_VIEW_CONFIG.bearing,
          duration: 800,
          essential: true,
        });
      }
    }
  }, [flyTarget, cameraMode, map, isLoaded]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    if (cameraMode !== 'chase' || selectedDriverLat == null || selectedDriverLng == null || !selectedDriverId) {
      lastPositionRef.current = null;
      return;
    }

    const lat = selectedDriverLat;
    const lng = selectedDriverLng;
    const bearing = selectedDriverHeading ?? 0;

    const isNewTarget = lastPositionRef.current === null;
    lastPositionRef.current = { lat, lng };

    if (isNewTarget) {
      map.easeTo({
        center: [lng, lat],
        bearing,
        pitch: CHASE_VIEW_CONFIG.pitch,
        zoom: CHASE_VIEW_CONFIG.zoom,
        duration: 800,
        essential: true,
      });
    } else {
      map.stop();
      map.jumpTo({
        center: [lng, lat],
        bearing,
      });
    }
  }, [cameraMode, selectedDriverId, map, isLoaded, selectedDriverLat, selectedDriverLng, selectedDriverHeading]);

  return null;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('chase3d');
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ latitude: number; longitude: number } | null>(null);
  const mapRef = useRef<MapRef>(null);

  const tileStyle: TileStyle =
    viewMode === 'chase3d' ? 'openstreetmap3d' : 'openstreetmap';
  const cameraMode: CameraMode =
    viewMode === 'chase3d' ? 'chase' : 'top';
  const selectedStyle = TILE_STYLES[tileStyle];

  const allLocations = useMemo(() => locations, [locations]);

  const animatedVehicles = useVehicleAnimation(allLocations);

  // Auto-select first driver when locations become available
  useEffect(() => {
    if (!selectedDriverId && locations.length > 0) {
      const firstDriver = locations[0];
      const state = animatedVehicles.get(firstDriver.driverId);
      if (state) {
        setFlyTarget({ latitude: state.currentLat, longitude: state.currentLng });
        setSelectedDriverId(firstDriver.driverId);
      }
    }
  }, [locations, selectedDriverId, animatedVehicles]);

  const selectedDriver = useMemo(
    () => selectedDriverId ? animatedVehicles.get(selectedDriverId) || null : null,
    [animatedVehicles, selectedDriverId]
  );

  const handleDriverClick = useCallback((driverId: string) => {
    const state = animatedVehicles.get(driverId);
    if (state) {
      setFlyTarget({ latitude: state.currentLat, longitude: state.currentLng });
      setSelectedDriverId(driverId);
      setViewMode('chase3d');
    }
  }, [animatedVehicles]);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'top') {
      if (selectedDriver) {
        const state = animatedVehicles.get(selectedDriver.driverId);
        if (state) {
          setFlyTarget({ latitude: state.currentLat, longitude: state.currentLng });
        }
      }
    } else {
      setFlyTarget(null);
    }
  }, [selectedDriver, animatedVehicles]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-4 px-4 py-2 border-b shrink-0 bg-white">
        <button
          onClick={() => setSidebarOpen(o => !o)}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          {sidebarOpen ? 'Hide' : 'Show'} Drivers
        </button>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'h-2.5 w-2.5 rounded-full',
              connected ? 'bg-green-500 animate-pulse' : 'bg-red-400'
            )}
          />
          <span className="text-sm font-medium text-gray-700">
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>
        <span className="text-sm text-muted-foreground">
          {locations.length} driver{locations.length !== 1 ? 's' : ''}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <select
              value={viewMode}
              onChange={(e) => handleViewModeChange(e.target.value as ViewMode)}
              disabled={!selectedDriver}
              className="appearance-none bg-background text-foreground rounded-md border pl-2 pr-7 py-1 text-xs font-medium shadow-sm cursor-pointer hover:border-foreground/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="view-mode-select"
              title={VIEW_MODE_OPTIONS.find(o => o.value === viewMode)?.description}
            >
              {VIEW_MODE_OPTIONS.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={!selectedDriver}
                  >
                    {opt.label}
                  </option>
              ))}
            </select>
            <svg
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 pointer-events-none text-muted-foreground"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>
      </div>

      <div className="flex-1 relative flex">
        <div className="flex-1 relative">
          <Map
            ref={mapRef}
            center={SRI_LANKA_CENTER}
            zoom={DEFAULT_ZOOM}
            className="h-full w-full"
            showAttribution={false}
            styles={
              selectedStyle
                ? { light: selectedStyle, dark: selectedStyle }
                : undefined
            }
          >
            <MapControls showZoom showCompass />
            <CameraController
              flyTarget={flyTarget}
              cameraMode={cameraMode}
              selectedDriverId={selectedDriverId}
              selectedDriverLat={selectedDriver?.smoothedLat ?? null}
              selectedDriverLng={selectedDriver?.smoothedLng ?? null}
              selectedDriverHeading={selectedDriver?.smoothedHeading ?? null}
            />

            {Array.from(animatedVehicles.values()).map((vehicle) => (
              <MapMarker
                key={vehicle.driverId}
                longitude={vehicle.smoothedLng}
                latitude={vehicle.smoothedLat}
                onClick={() => handleDriverClick(vehicle.driverId)}
                rotationAlignment={viewMode === 'top' ? 'map' : 'viewport'}
                pitchAlignment="viewport"
                offset={[0, 0]}
              >
                <MarkerContent>
                  <div
                    className="relative flex items-center justify-center"
                    style={{
                      width: 128,
                      height: 128,
                      marginLeft: -64,
                      marginTop: -64,
                    }}
                  >
                    <div
                      className="relative"
                      style={{
                        transform: viewMode === 'top' ? `rotate(${vehicle.smoothedHeading}deg)` : undefined,
                        transformOrigin: 'center center',
                        transition: 'transform 0.08s linear',
                      }}
                    >
                      <TruckMarker3D size={128} perspective={viewMode === 'chase3d' ? 'back' : undefined} />
                    </div>
                  </div>
                </MarkerContent>
                <MarkerPopup>
                  <div className="text-sm leading-relaxed min-w-[200px]">
                    <p className="font-semibold text-base mb-2">{vehicle.driverName}</p>
                    <div className="grid grid-cols-[80px_1fr] gap-y-1 text-xs">
                      <span className="text-muted-foreground">Lat</span>
                      <span className="font-mono tabular-nums">{vehicle.currentLat.toFixed(6)}</span>
                      <span className="text-muted-foreground">Lng</span>
                      <span className="font-mono tabular-nums">{vehicle.currentLng.toFixed(6)}</span>
                      <span className="text-muted-foreground">Heading</span>
                      <span className="font-mono tabular-nums">{(vehicle.currentHeading ?? 0).toFixed(0)}°</span>
                      {vehicle.speed !== null && (
                        <>
                          <span className="text-muted-foreground">Speed</span>
                          <span className="font-mono tabular-nums">{(vehicle.speed * 3.6).toFixed(1)} km/h</span>
                        </>
                      )}
                    </div>
                    {vehicle.driverId === selectedDriverId && (
                      <div className="mt-2 pt-2 border-t flex items-center gap-1.5 text-xs">
                        <span className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          viewMode === 'chase3d' ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500 animate-pulse'
                        )} />
                        <span className="font-medium">
                          {viewMode === 'chase3d' ? 'Chase view (3D) active' : 'Top view active'}
                        </span>
                      </div>
                    )}
                  </div>
                </MarkerPopup>
              </MapMarker>
            ))}
          </Map>
        </div>

        <div
          className={cn(
            'h-full bg-white/95 backdrop-blur-md border-r transition-all duration-300 overflow-y-auto shrink-0',
            sidebarOpen ? 'w-56 opacity-100' : 'w-0 opacity-0 overflow-hidden'
          )}
        >
          {sidebarOpen && (
            <div className="p-3 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                Active Drivers
              </p>
              {animatedVehicles.size === 0 && (
                <p className="text-xs text-muted-foreground/40">No drivers online</p>
              )}
              {Array.from(animatedVehicles.values()).map((vehicle) => {
                const hue = hashToHue(vehicle.driverId);
                return (
                  <button
                    key={vehicle.driverId}
                    onClick={() => handleDriverClick(vehicle.driverId)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-accent transition-colors mb-1',
                      selectedDriverId === vehicle.driverId && 'bg-accent'
                    )}
                  >
                    {vehicle.photoUrl ? (
                      <img
                        src={vehicle.photoUrl}
                        alt={vehicle.driverName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: `hsl(${hue}, 55%, 50%)` }}
                      >
                        {getInitials(vehicle.driverName)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{vehicle.driverName}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {vehicle.speed !== null ? `${(vehicle.speed * 3.6).toFixed(0)} km/h` : '—'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 px-4 py-3 border-t bg-white shrink-0">
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Speed</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver?.speed !== null && selectedDriver?.speed !== undefined
              ? (selectedDriver.speed * 3.6).toFixed(0)
              : '0'}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">km/h</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Heading</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver ? (selectedDriver.smoothedHeading ?? 0).toFixed(0) : '—'}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">°</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Position</p>
          <p className="text-xl font-extrabold tabular-nums text-muted-foreground">
            {selectedDriver
              ? `${selectedDriver.smoothedLat.toFixed(4)}, ${selectedDriver.smoothedLng.toFixed(4)}`
              : '—'}
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Accuracy</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver?.accuracy !== null && selectedDriver?.accuracy !== undefined
              ? `±${selectedDriver.accuracy.toFixed(0)}`
              : '—'}
            {selectedDriver?.accuracy !== null && selectedDriver?.accuracy !== undefined && (
              <span className="text-xs font-semibold text-muted-foreground ml-0.5">m</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
