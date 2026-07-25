import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking } from '@/hooks/useDriverTracking';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PlayIcon, PauseIcon, EyeIcon, PlaneIcon, CrosshairIcon } from 'lucide-react';
import {
  Map,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MarkerLabel,
  MapControls,
  useMap,
  type MapRef,
} from '@/components/ui/map';
import { TruckMarker3D } from '@/components/ui/truck-marker-3d';

const ANIMATION_DURATION = 2000;
const HEADING_SMOOTHING = 0.12;
const MIN_MOVEMENT_THRESHOLD = 0.00001;

function shortestAngleDifference(current: number, target: number): number {
  return ((target - current + 540) % 360) - 180;
}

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

interface VehicleState {
  driverId: string;
  driverName: string;
  currentLat: number;
  currentLng: number;
  targetLat: number;
  targetLng: number;
  currentHeading: number;
  targetHeading: number;
  animationStartTime: number;
  lastUpdateTime: number;
  recordedAt?: string;
  photoUrl?: string;
  speed: number | null;
  accuracy: number | null;
}

function useVehicleAnimation(
  locations: { driverId: string; driverName: string; latitude: number; longitude: number; bearing: number | null; speed: number | null; accuracy?: number | null; recordedAt?: string; photoUrl?: string }[],
  simulating: boolean,
  demoRoute: { lat: number; lng: number }[],
  demoStateRef: React.MutableRefObject<{ routeIndex: number; progress: number; currentPos: { lat: number; lng: number }; bearing: number }>
) {
  const vehicleStatesRef = useRef<globalThis.Map<string, VehicleState>>(new globalThis.Map());
  const [renderedStates, setRenderedStates] = useState<globalThis.Map<string, VehicleState>>(new globalThis.Map());
  const animFrameRef = useRef<number | null>(null);
  const lastGpsUpdateRef = useRef<globalThis.Map<string, number>>(new globalThis.Map());
  const demoRouteRef = useRef(demoRoute);

  useEffect(() => {
    const now = performance.now();

    locations.forEach((loc) => {
      const existing = vehicleStatesRef.current.get(loc.driverId);

      if (existing) {
        const movement = Math.hypot(
          loc.latitude - existing.targetLat,
          loc.longitude - existing.targetLng
        );

        if (movement > MIN_MOVEMENT_THRESHOLD) {
          existing.targetLat = loc.latitude;
          existing.targetLng = loc.longitude;
          existing.animationStartTime = now;
          lastGpsUpdateRef.current.set(loc.driverId, now);

          if (loc.bearing !== null && loc.bearing !== undefined) {
            existing.targetHeading = loc.bearing;
          } else {
            existing.targetHeading = calculateBearing(
              existing.currentLat,
              existing.currentLng,
              loc.latitude,
              loc.longitude
            );
          }
          existing.speed = loc.speed;
          existing.accuracy = loc.accuracy ?? existing.accuracy;
          existing.recordedAt = loc.recordedAt;
          existing.lastUpdateTime = now;
        }
      } else {
        vehicleStatesRef.current.set(loc.driverId, {
          driverId: loc.driverId,
          driverName: loc.driverName,
          currentLat: loc.latitude,
          currentLng: loc.longitude,
          targetLat: loc.latitude,
          targetLng: loc.longitude,
          currentHeading: loc.bearing ?? 0,
          targetHeading: loc.bearing ?? 0,
          animationStartTime: now,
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
    const animate = (timestamp: number) => {
      let hasActiveAnimation = false;
      const duration = Math.min(Math.max(ANIMATION_DURATION, 1000), 10000);

      if (simulating && demoRouteRef.current.length > 0) {
        const demoState = demoStateRef.current;
        const route = demoRouteRef.current;
        const speed = 0.004;

        const from = route[demoState.routeIndex];
        const to = route[(demoState.routeIndex + 1) % route.length];

        demoState.progress += speed;

        if (demoState.progress >= 1) {
          demoState.progress = 0;
          demoState.routeIndex = (demoState.routeIndex + 1) % route.length;
        }

        demoState.currentPos.lat = from.lat + (to.lat - from.lat) * demoState.progress;
        demoState.currentPos.lng = from.lng + (to.lng - from.lng) * demoState.progress;

        const dLat = to.lat - from.lat;
        const dLng = to.lng - from.lng;
        demoState.bearing = (Math.atan2(dLng, dLat) * 180) / Math.PI;

        const demoVehicle = vehicleStatesRef.current.get('demo-driver');
        if (demoVehicle) {
          const movement = Math.hypot(
            demoState.currentPos.lat - demoVehicle.targetLat,
            demoState.currentPos.lng - demoVehicle.targetLng
          );

          if (movement > MIN_MOVEMENT_THRESHOLD) {
            demoVehicle.targetLat = demoState.currentPos.lat;
            demoVehicle.targetLng = demoState.currentPos.lng;
            demoVehicle.animationStartTime = timestamp;
            demoVehicle.targetHeading = (demoState.bearing + 360) % 360;
            demoVehicle.speed = 30;
          }
        } else {
          vehicleStatesRef.current.set('demo-driver', {
            driverId: 'demo-driver',
            driverName: 'Demo Driver',
            currentLat: demoState.currentPos.lat,
            currentLng: demoState.currentPos.lng,
            targetLat: demoState.currentPos.lat,
            targetLng: demoState.currentPos.lng,
            currentHeading: demoState.bearing,
            targetHeading: demoState.bearing,
            animationStartTime: timestamp,
            lastUpdateTime: timestamp,
            photoUrl: undefined,
            speed: 30,
            accuracy: 5,
          });
        }
      }

      vehicleStatesRef.current.forEach((state) => {
        const elapsed = timestamp - state.animationStartTime;
        const progress = Math.min(elapsed / duration, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        const needsAnimation =
          Math.abs(state.targetLat - state.currentLat) > MIN_MOVEMENT_THRESHOLD ||
          Math.abs(state.targetLng - state.currentLng) > MIN_MOVEMENT_THRESHOLD ||
          Math.abs(shortestAngleDifference(state.currentHeading, state.targetHeading)) > 0.5;

        if (needsAnimation && progress < 1) {
          hasActiveAnimation = true;

          state.currentLat =
            state.currentLat + (state.targetLat - state.currentLat) * easedProgress;
          state.currentLng =
            state.currentLng + (state.targetLng - state.currentLng) * easedProgress;

          const headingDiff = shortestAngleDifference(
            state.currentHeading,
            state.targetHeading
          );
          state.currentHeading =
            (state.currentHeading + headingDiff * HEADING_SMOOTHING + 360) % 360;
        } else if (progress >= 1) {
          state.currentLat = state.targetLat;
          state.currentLng = state.targetLng;
          state.currentHeading = state.targetHeading;
        }
      });

      setRenderedStates(new globalThis.Map(vehicleStatesRef.current));

      if (hasActiveAnimation || simulating) {
        animFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [simulating]);

  return renderedStates;
}

const TILE_STYLES = {
  default: undefined,
  openstreetmap: 'https://tiles.openfreemap.org/styles/bright',
  openstreetmap3d: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

type TileStyle = keyof typeof TILE_STYLES;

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

type CameraMode = 'free' | 'top' | 'chase';

const TOP_VIEW_CONFIG = { pitch: 0, bearing: 0, zoom: 14 };
const CHASE_VIEW_CONFIG = { pitch: 65, zoom: 17, followBearing: true };

function CameraController({
  flyTarget,
  simulating,
  cameraMode,
  chaseTarget,
  selectedDriver,
}: {
  flyTarget: { latitude: number; longitude: number } | null;
  simulating: boolean;
  cameraMode: CameraMode;
  chaseTarget: { lat: number; lng: number; heading: number } | null;
  selectedDriver: boolean;
}) {
  const { map, isLoaded } = useMap();
  const lastChasePosRef = useRef<{ lat: number; lng: number } | null>(null);
  const isUserInteractingRef = useRef(false);

  useEffect(() => {
    if (!map || !isLoaded) return;
    const onStart = () => { isUserInteractingRef.current = true; };
    const onEnd = () => { isUserInteractingRef.current = false; };
    map.on('mousedown', onStart);
    map.on('touchstart', onStart);
    map.on('mouseup', onEnd);
    map.on('touchend', onEnd);
    map.on('wheel', onStart);
    return () => {
      map.off('mousedown', onStart);
      map.off('touchstart', onStart);
      map.off('mouseup', onEnd);
      map.off('touchend', onEnd);
      map.off('wheel', onStart);
    };
  }, [map, isLoaded]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    if (cameraMode !== 'top') return;

    const current = { bearing: map.getBearing(), pitch: map.getPitch(), zoom: map.getZoom() };
    const needsChange =
      Math.abs(current.pitch - TOP_VIEW_CONFIG.pitch) > 1 ||
      Math.abs(current.bearing - TOP_VIEW_CONFIG.bearing) > 1;

    if (needsChange) {
      map.easeTo({
        pitch: TOP_VIEW_CONFIG.pitch,
        bearing: TOP_VIEW_CONFIG.bearing,
        duration: 800,
        essential: true,
      });
    }
  }, [cameraMode, map, isLoaded]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    if (cameraMode !== 'top' || !flyTarget) return;

    map.easeTo({
      center: [flyTarget.longitude, flyTarget.latitude],
      zoom: Math.max(map.getZoom(), TOP_VIEW_CONFIG.zoom),
      duration: simulating ? 150 : 600,
      essential: true,
    });
  }, [flyTarget, cameraMode, simulating, map, isLoaded]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    if (cameraMode !== 'chase' || !chaseTarget || !selectedDriver) return;

    if (isUserInteractingRef.current) return;

    const center: [number, number] = [chaseTarget.lng, chaseTarget.lat];
    const bearing = CHASE_VIEW_CONFIG.followBearing ? -chaseTarget.heading : map.getBearing();

    const movement = lastChasePosRef.current
      ? Math.hypot(
          chaseTarget.lat - lastChasePosRef.current.lat,
          chaseTarget.lng - lastChasePosRef.current.lng
        )
      : Infinity;

    const shouldAnimate = movement > 0.00002;

    if (shouldAnimate) {
      map.easeTo({
        center,
        bearing,
        pitch: CHASE_VIEW_CONFIG.pitch,
        zoom: CHASE_VIEW_CONFIG.zoom,
        duration: simulating ? 100 : 400,
        essential: true,
      });
      lastChasePosRef.current = { lat: chaseTarget.lat, lng: chaseTarget.lng };
    }
  }, [chaseTarget, cameraMode, selectedDriver, simulating, map, isLoaded]);

  useEffect(() => {
    if (cameraMode !== 'chase') {
      lastChasePosRef.current = null;
    }
  }, [cameraMode]);

  return null;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [tileStyle, setTileStyle] = useState<TileStyle>('openstreetmap3d');
  const [simulating, setSimulating] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ latitude: number; longitude: number } | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('free');
  const mapRef = useRef<MapRef>(null);
  const selectedStyle = TILE_STYLES[tileStyle];
  const is3D = tileStyle === 'openstreetmap3d';
  const demoStateRef = useRef({
    routeIndex: 0,
    progress: 0,
    currentPos: { lat: 0, lng: 0 },
    bearing: 0,
  });

  const demoRoute = useMemo(() => {
    const baseLat = 6.9271;
    const baseLng = 79.8612;
    const pts: { lat: number; lng: number }[] = [];
    const N = 120;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = 0.003 + Math.sin(a * 3) * 0.0008;
      pts.push({
        lat: baseLat + Math.sin(a) * r,
        lng: baseLng + Math.cos(a) * r * 1.4,
      });
    }
    return pts;
  }, []);

  const allLocations = useMemo(() => {
    return locations;
  }, [locations]);

  const animatedVehicles = useVehicleAnimation(allLocations, simulating, demoRoute, demoStateRef);

  const selectedDriver = useMemo(
    () => selectedDriverId ? animatedVehicles.get(selectedDriverId) || null : null,
    [animatedVehicles, selectedDriverId]
  );

  const handleDriverClick = useCallback((driverId: string) => {
    const state = animatedVehicles.get(driverId);
    if (state) {
      setFlyTarget({ latitude: state.currentLat, longitude: state.currentLng });
      setSelectedDriverId(driverId);
      setCameraMode('chase');
    }
  }, [animatedVehicles]);

  const chaseTarget = useMemo(() => {
    if (cameraMode !== 'chase' || !selectedDriver) return null;
    return {
      lat: selectedDriver.currentLat,
      lng: selectedDriver.currentLng,
      heading: selectedDriver.currentHeading,
    };
  }, [cameraMode, selectedDriver]);

  const handleCameraModeChange = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    if (mode === 'top' && selectedDriver) {
      const state = animatedVehicles.get(selectedDriver.driverId);
      if (state) {
        setFlyTarget({ latitude: state.currentLat, longitude: state.currentLng });
      }
    }
  }, [selectedDriver, animatedVehicles]);

  useEffect(() => {
    if (!is3D) return;
    mapRef.current?.easeTo({ pitch: is3D ? 60 : 0, duration: 500 });
  }, [is3D]);

  useEffect(() => {
    if (simulating && demoRoute.length > 0) {
      demoStateRef.current.currentPos = { ...demoRoute[0] };
      demoStateRef.current.routeIndex = 0;
      demoStateRef.current.progress = 0;
    }
  }, [simulating, demoRoute]);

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
              connected || simulating ? 'bg-green-500 animate-pulse' : 'bg-red-400'
            )}
          />
          <span className="text-sm font-medium text-gray-700">
            {simulating ? 'Demo' : connected ? 'Live' : 'Offline'}
          </span>
        </div>
        <span className="text-sm text-muted-foreground">
          {simulating ? 1 : locations.length} driver{(simulating ? 1 : locations.length) !== 1 ? 's' : ''}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center bg-muted/50 rounded-md p-0.5" data-testid="camera-mode-group">
            <button
              onClick={() => handleCameraModeChange('free')}
              className={cn(
                'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                cameraMode === 'free' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
              data-testid="camera-mode-free"
              title="Free view (manual control)"
            >
              <EyeIcon className="h-3.5 w-3.5" /> Free
            </button>
            <button
              onClick={() => handleCameraModeChange('top')}
              disabled={!selectedDriver}
              className={cn(
                'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                cameraMode === 'top' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
                !selectedDriver && 'opacity-40 cursor-not-allowed'
              )}
              data-testid="camera-mode-top"
              title="Top view (bird's eye, follows selected driver)"
            >
              <PlaneIcon className="h-3.5 w-3.5" /> Top
            </button>
            <button
              onClick={() => handleCameraModeChange('chase')}
              disabled={!selectedDriver}
              className={cn(
                'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                cameraMode === 'chase' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
                !selectedDriver && 'opacity-40 cursor-not-allowed'
              )}
              data-testid="camera-mode-chase"
              title="Chase view (follows behind selected driver, bearing-locked)"
            >
              <CrosshairIcon className="h-3.5 w-3.5" /> Chase
            </button>
          </div>
          <select
            value={tileStyle}
            onChange={(e) => setTileStyle(e.target.value as TileStyle)}
            className="bg-background text-foreground rounded-md border px-2 py-1 text-xs font-medium shadow-sm"
          >
            <option value="default">Default (Carto)</option>
            <option value="openstreetmap">OpenStreetMap</option>
            <option value="openstreetmap3d">OpenStreetMap 3D</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSimulating(s => !s)}
            className="h-8"
          >
            {simulating ? (
              <>
                <PauseIcon className="h-3.5 w-3.5 mr-1.5" />
                Stop
              </>
            ) : (
              <>
                <PlayIcon className="h-3.5 w-3.5 mr-1.5" />
                Demo
              </>
            )}
          </Button>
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
              simulating={simulating}
              cameraMode={cameraMode}
              chaseTarget={chaseTarget}
              selectedDriver={!!selectedDriver}
            />

            {Array.from(animatedVehicles.values()).map((vehicle) => (
              <MapMarker
                key={vehicle.driverId}
                longitude={vehicle.currentLng}
                latitude={vehicle.currentLat}
                onClick={() => handleDriverClick(vehicle.driverId)}
                rotationAlignment="map"
                pitchAlignment="viewport"
                offset={[0, 0]}
              >
                <MarkerContent>
                  <div
                    className="relative flex items-center justify-center"
                    style={{
                      width: 96,
                      height: 96,
                      marginLeft: -48,
                      marginTop: -48,
                    }}
                  >
                    <div
                      className="relative"
                      style={{
                        transform: `rotate(${-vehicle.currentHeading}deg)`,
                        transformOrigin: 'center center',
                        transition: 'transform 0.15s ease-out',
                      }}
                    >
                      <TruckMarker3D size={96} />
                    </div>
                  </div>
                  <MarkerLabel position="bottom">
                    {vehicle.driverName}
                  </MarkerLabel>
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
                      <span className="font-mono tabular-nums">{vehicle.currentHeading.toFixed(0)}°</span>
                      {vehicle.speed !== null && (
                        <>
                          <span className="text-muted-foreground">Speed</span>
                          <span className="font-mono tabular-nums">{(vehicle.speed * 3.6).toFixed(1)} km/h</span>
                        </>
                      )}
                    </div>
                    {vehicle.driverId === selectedDriverId && cameraMode !== 'free' && (
                      <div className="mt-2 pt-2 border-t flex items-center gap-1.5 text-xs">
                        <span className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          cameraMode === 'chase' ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500 animate-pulse'
                        )} />
                        <span className="font-medium">
                          {cameraMode === 'chase' ? 'Chase view active' : 'Top view active'}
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
              : (simulating ? '30' : '0')}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">km/h</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Heading</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver ? selectedDriver.currentHeading.toFixed(0) : '—'}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">°</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Position</p>
          <p className="text-xl font-extrabold tabular-nums text-muted-foreground">
            {selectedDriver
              ? `${selectedDriver.currentLat.toFixed(4)}, ${selectedDriver.currentLng.toFixed(4)}`
              : '—'}
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Accuracy</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver?.accuracy !== null && selectedDriver?.accuracy !== undefined
              ? `±${selectedDriver.accuracy.toFixed(0)}`
              : (simulating ? '±5' : '—')}
            {selectedDriver?.accuracy !== null && selectedDriver?.accuracy !== undefined && (
              <span className="text-xs font-semibold text-muted-foreground ml-0.5">m</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
