import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking, type DriverLocationUpdate } from '@/hooks/useDriverTracking';
import { cn } from '@/lib/utils';
import { RotateCw } from 'lucide-react';
import {
  Map as MapContainer,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MapControls,
  useMap,
  type MapRef,
} from '@/components/ui/map';
import { TruckMarker3D } from '@/components/ui/truck-marker-3d';

const MIN_SPEED_THRESHOLD_KMH = 1.0;
const MIN_HEADING_CHANGE_DEGREES = 5.0;
const POSITION_SMOOTHING_MOVING = 0.15;
const POSITION_SMOOTHING_STATIONARY = 0.02;
const HEADING_SMOOTHING_MOVING = 0.15;
const HEADING_SMOOTHING_STATIONARY = 0.02;
const DEFAULT_INTERPOLATION_INTERVAL_MS = 1000;
const MIN_INTERPOLATION_INTERVAL_MS = 500;
const MAX_INTERPOLATION_INTERVAL_MS = 5000;

interface VehiclePosition {
  driverId: string;
  driverName: string;
  photoUrl?: string;
  currentLat: number;
  currentLng: number;
  currentHeading: number;
  targetLat: number;
  targetLng: number;
  targetHeading: number;
  smoothedLat: number;
  smoothedLng: number;
  smoothedHeading: number;
  bearing: number | null;
  speed: number | null;
  accuracy: number | null;
  lastUpdateTime: number;
  expectedInterval: number;
  lastHeading: number | null;
}

function normalizeAngle(angle: number): number {
  angle = angle % 360;
  if (angle > 180) angle -= 360;
  if (angle < -180) angle += 360;
  return angle;
}

function easeOut(t: number): number {
  return 1 - Math.pow(1 - Math.min(t, 1), 2);
}

function getExpectedInterval(speed: number | null): number {
  if (speed === null || speed < MIN_SPEED_THRESHOLD_KMH) {
    return MAX_INTERPOLATION_INTERVAL_MS;
  }
  if (speed < 20) {
    return 2000;
  }
  if (speed < 60) {
    return DEFAULT_INTERPOLATION_INTERVAL_MS;
  }
  return MIN_INTERPOLATION_INTERVAL_MS;
}

const POSITION_THRESHOLD = 0.000001;
const HEADING_THRESHOLD = 0.1;

function useVehicleInterpolation(locations: DriverLocationUpdate[]) {
  const vehicleStatesRef = useRef<Map<string, VehiclePosition>>(new Map());
  const [renderedStates, setRenderedStates] = useState<Map<string, VehiclePosition>>(new Map());
  const rafIdRef = useRef<number>(0);
  const lastRenderedRef = useRef<Map<string, { lat: number; lng: number; heading: number }>>(new Map());

  useEffect(() => {
    const now = performance.now();

    locations.forEach((loc) => {
      const existing = vehicleStatesRef.current.get(loc.driverId);
      const speedKmh = loc.speed !== null ? loc.speed * 3.6 : null;
      const expectedInterval = getExpectedInterval(loc.speed);

      if (existing) {
        existing.targetLat = loc.latitude;
        existing.targetLng = loc.longitude;
        existing.targetHeading = loc.bearing ?? existing.targetHeading;
        existing.lastUpdateTime = now;
        existing.expectedInterval = expectedInterval;
        existing.speed = loc.speed;
        existing.accuracy = loc.accuracy ?? existing.accuracy;
      } else {
        vehicleStatesRef.current.set(loc.driverId, {
          driverId: loc.driverId,
          driverName: loc.driverName,
          photoUrl: loc.photoUrl,
          currentLat: loc.latitude,
          currentLng: loc.longitude,
          currentHeading: loc.bearing ?? 0,
          smoothedLat: loc.latitude,
          smoothedLng: loc.longitude,
          smoothedHeading: loc.bearing ?? 0,
          targetLat: loc.latitude,
          targetLng: loc.longitude,
          targetHeading: loc.bearing ?? 0,
          bearing: loc.bearing,
          speed: loc.speed,
          accuracy: loc.accuracy,
          lastUpdateTime: now,
          expectedInterval: expectedInterval,
          lastHeading: loc.bearing,
        });
      }
    });

    const removeIds = Array.from(vehicleStatesRef.current.keys()).filter(
      (id) => !locations.find((l) => l.driverId === id)
    );
    removeIds.forEach((id) => {
      vehicleStatesRef.current.delete(id);
      lastRenderedRef.current.delete(id);
    });
  }, [locations]);

  useEffect(() => {
    let lastFrameTime = 0;
    const TARGET_FPS = 30;
    const FRAME_INTERVAL = 1000 / TARGET_FPS;

    const animate = (time: number) => {
      const delta = time - lastFrameTime;

      if (delta >= FRAME_INTERVAL) {
        lastFrameTime = time - (delta % FRAME_INTERVAL);

        let hasSignificantChange = false;

        vehicleStatesRef.current.forEach((state) => {
          const speedKmh = state.speed !== null ? state.speed * 3.6 : null;
          const isStationary = speedKmh !== null && speedKmh < MIN_SPEED_THRESHOLD_KMH;
          const smoothing = isStationary ? POSITION_SMOOTHING_STATIONARY : POSITION_SMOOTHING_MOVING;
          const headingSmoothing = isStationary ? HEADING_SMOOTHING_STATIONARY : HEADING_SMOOTHING_MOVING;

          state.smoothedLat += (state.targetLat - state.smoothedLat) * smoothing;
          state.smoothedLng += (state.targetLng - state.smoothedLng) * smoothing;

          const headingDiff = normalizeAngle(state.targetHeading - state.smoothedHeading);
          state.smoothedHeading = (state.smoothedHeading + headingDiff * headingSmoothing + 360) % 360;

          const lastRendered = lastRenderedRef.current.get(state.driverId);
          if (!lastRendered ||
              Math.abs(state.smoothedLat - lastRendered.lat) > POSITION_THRESHOLD ||
              Math.abs(state.smoothedLng - lastRendered.lng) > POSITION_THRESHOLD ||
              Math.abs(normalizeAngle(state.smoothedHeading - lastRendered.heading)) > HEADING_THRESHOLD) {
            hasSignificantChange = true;
            lastRenderedRef.current.set(state.driverId, {
              lat: state.smoothedLat,
              lng: state.smoothedLng,
              heading: state.smoothedHeading,
            });
          }
        });

        if (hasSignificantChange) {
          setRenderedStates(new Map(vehicleStatesRef.current));
        }
      }

      rafIdRef.current = requestAnimationFrame(animate);
    };

    rafIdRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafIdRef.current);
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

    const isInitialTarget = lastPositionRef.current === null;
    const lat = selectedDriverLat;
    const lng = selectedDriverLng;
    const bearing = selectedDriverHeading ?? 0;
    lastPositionRef.current = { lat, lng };

    if (isInitialTarget) {
      map.easeTo({
        center: [lng, lat],
        bearing,
        pitch: CHASE_VIEW_CONFIG.pitch,
        zoom: CHASE_VIEW_CONFIG.zoom,
        duration: 800,
        essential: true,
      });
    }
  }, [cameraMode, selectedDriverId, map, isLoaded, selectedDriverLat, selectedDriverLng, selectedDriverHeading]);

  useEffect(() => {
    if (!map || !isLoaded || cameraMode !== 'chase') return;
    if (selectedDriverLat == null || selectedDriverLng == null) return;

    let rafId: number;
    let lastCameraPos = { lat: 0, lng: 0 };
    const CAMERA_THRESHOLD = 0.00001;

    const updateCamera = () => {
      if (selectedDriverLat == null || selectedDriverLng == null) {
        rafId = requestAnimationFrame(updateCamera);
        return;
      }

      const lat = selectedDriverLat;
      const lng = selectedDriverLng;
      const bearing = selectedDriverHeading ?? 0;

      if (Math.abs(lat - lastCameraPos.lat) > CAMERA_THRESHOLD ||
          Math.abs(lng - lastCameraPos.lng) > CAMERA_THRESHOLD) {
        map.easeTo({
          center: [lng, lat],
          bearing,
          duration: 250,
          essential: false,
        });
        lastCameraPos = { lat, lng };
      }

      rafId = requestAnimationFrame(updateCamera);
    };

    rafId = requestAnimationFrame(updateCamera);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [map, isLoaded, cameraMode, selectedDriverLat, selectedDriverLng, selectedDriverHeading]);

  return null;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('chase3d');
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showFrontView, setShowFrontView] = useState(false);
  const mapRef = useRef<MapRef>(null);

  const tileStyle: TileStyle =
    viewMode === 'chase3d' ? 'openstreetmap3d' : 'openstreetmap';
  const cameraMode: CameraMode =
    viewMode === 'chase3d' ? 'chase' : 'top';
  const selectedStyle = TILE_STYLES[tileStyle];

  const allLocations = useMemo(() => locations, [locations]);

  const animatedVehicles = useVehicleInterpolation(allLocations);

  useEffect(() => {
    if (!selectedDriverId && locations.length > 0) {
      const firstDriver = locations[0];
      const state = animatedVehicles.get(firstDriver.driverId);
      if (state) {
        setFlyTarget({ latitude: state.smoothedLat, longitude: state.smoothedLng });
        setSelectedDriverId(firstDriver.driverId);
      }
    }
  }, [locations, selectedDriverId, animatedVehicles]);

  const selectedDriverRef = useRef<{ smoothedLat: number; smoothedLng: number; smoothedHeading: number; driverName: string } | null>(null);
  const selectedDriver = useMemo(() => {
    if (!selectedDriverId) return null;
    const state = animatedVehicles.get(selectedDriverId);
    if (!state) return selectedDriverRef.current;

    const hasChanged = !selectedDriverRef.current ||
      selectedDriverRef.current.smoothedLat !== state.smoothedLat ||
      selectedDriverRef.current.smoothedLng !== state.smoothedLng ||
      selectedDriverRef.current.smoothedHeading !== state.smoothedHeading;

    if (hasChanged || !selectedDriverRef.current) {
      selectedDriverRef.current = {
        smoothedLat: state.smoothedLat,
        smoothedLng: state.smoothedLng,
        smoothedHeading: state.smoothedHeading,
        driverName: state.driverName,
      };
    }
    return selectedDriverRef.current;
  }, [animatedVehicles, selectedDriverId]);

  const handleDriverClick = useCallback((driverId: string) => {
    const state = animatedVehicles.get(driverId);
    if (state) {
      setFlyTarget({ latitude: state.smoothedLat, longitude: state.smoothedLng });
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
          setFlyTarget({ latitude: state.smoothedLat, longitude: state.smoothedLng });
        }
      }
    } else {
      setFlyTarget(null);
    }
  }, [selectedDriver, animatedVehicles]);

  // Determine the perspective based on view mode and front view toggle
  const getTruckPerspective = useCallback(() => {
    if (showFrontView) {
      return 'front';
    }
    if (viewMode === 'chase3d') {
      return 'back';
    }
    return undefined;
  }, [showFrontView, viewMode]);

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
          <MapContainer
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
            <button
              onClick={() => setShowFrontView(v => !v)}
              className={cn(
                "absolute z-10 border bg-background/90 backdrop-blur-sm rounded-md p-2 shadow-sm",
                "hover:bg-accent transition-colors cursor-pointer",
                "top-4 right-2",
                showFrontView && "bg-blue-100 border-blue-300"
              )}
              title={showFrontView ? "Show back view" : "Show front view"}
            >
              <RotateCw className={cn("size-4", showFrontView && "text-blue-600")} />
            </button>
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
                        transition: 'transform 0.1s linear',
                      }}
                    >
                      <TruckMarker3D 
                        size={128} 
                        perspective={getTruckPerspective()}
                        forceFrontView={showFrontView}
                      />
                    </div>
                  </div>
                </MarkerContent>
                <MarkerPopup>
                  <div className="text-sm leading-relaxed min-w-[200px]">
                    <p className="font-semibold text-base mb-2">{vehicle.driverName}</p>
                    <div className="grid grid-cols-[80px_1fr] gap-y-1 text-xs">
                      <span className="text-muted-foreground">Lat</span>
                      <span className="font-mono tabular-nums">{vehicle.smoothedLat.toFixed(6)}</span>
                      <span className="text-muted-foreground">Lng</span>
                      <span className="font-mono tabular-nums">{vehicle.smoothedLng.toFixed(6)}</span>
                      <span className="text-muted-foreground">Heading</span>
                      <span className="font-mono tabular-nums">{(vehicle.smoothedHeading ?? 0).toFixed(0)}°</span>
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
          </MapContainer>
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