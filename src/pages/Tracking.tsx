import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking, type DriverLocationUpdate } from '@/hooks/useDriverTracking';
import { cn } from '@/lib/utils';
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

interface SmoothDriver {
  driverId: string;
  driverName: string;
  photoUrl?: string;
  displayLat: number;
  displayLng: number;
  targetLat: number;
  targetLng: number;
  displayHeading: number;
  targetHeading: number;
  speed: number | null;
  accuracy: number | null;
}

function useSmoothDriverLocations(locations: DriverLocationUpdate[]) {
  const [smoothDrivers, setSmoothDrivers] = useState<SmoothDriver[]>([]);
  const targetsRef = useRef<Map<string, { lat: number; lng: number; heading: number; seq: number }>>(new Map());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const targets = targetsRef.current;

    locations.forEach(loc => {
      const existing = targets.get(loc.driverId);
      const isNewOrChanged = !existing ||
        existing.seq !== loc.seq ||
        Math.abs(existing.lat - loc.latitude) > 0.0000001 ||
        Math.abs(existing.lng - loc.longitude) > 0.0000001;

      if (isNewOrChanged) {
        targets.set(loc.driverId, {
          lat: loc.latitude,
          lng: loc.longitude,
          heading: loc.bearing ?? 0,
          seq: loc.seq,
        });
      }
    });

    const removeIds = Array.from(targets.keys()).filter(id => !locations.find(l => l.driverId === id));
    removeIds.forEach(id => targets.delete(id));

    setSmoothDrivers(prev => {
      const prevMap = new Map(prev.map(d => [d.driverId, d]));
      const next: SmoothDriver[] = [];

      locations.forEach(loc => {
        const target = targets.get(loc.driverId)!;
        const existing = prevMap.get(loc.driverId);

        if (existing) {
          existing.targetLat = target.lat;
          existing.targetLng = target.lng;
          existing.targetHeading = target.heading;
          existing.speed = loc.speed;
          existing.accuracy = loc.accuracy;
          next.push(existing);
        } else {
          next.push({
            driverId: loc.driverId,
            driverName: loc.driverName,
            photoUrl: loc.photoUrl,
            displayLat: loc.latitude,
            displayLng: loc.longitude,
            targetLat: loc.latitude,
            targetLng: loc.longitude,
            displayHeading: loc.bearing ?? 0,
            targetHeading: loc.bearing ?? 0,
            speed: loc.speed,
            accuracy: loc.accuracy,
          });
        }
      });

      return next;
    });

    if (rafRef.current === null) {
      const animate = () => {
        setSmoothDrivers(prev => {
          const targets = targetsRef.current;
          const next = prev.map(d => {
            const target = targets.get(d.driverId);
            if (!target) return d;

            const latDiff = Math.abs(d.displayLat - target.lat);
            const lngDiff = Math.abs(d.displayLng - target.lng);
            const headingDiff = Math.abs(d.displayHeading - target.heading);

            if (latDiff > 0.0000001 || lngDiff > 0.0000001 || headingDiff > 0.1) {
              return {
                ...d,
                displayLat: d.displayLat + (target.lat - d.displayLat) * 0.08,
                displayLng: d.displayLng + (target.lng - d.displayLng) * 0.08,
                displayHeading: d.displayHeading + (target.heading - d.displayHeading) * 0.1,
              };
            }
            return d;
          });
          return next;
        });

        rafRef.current = requestAnimationFrame(animate);
      };
      rafRef.current = requestAnimationFrame(animate);
    }
  }, [locations]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return smoothDrivers;
}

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
      map.easeTo({
        center: [lng, lat],
        bearing,
        duration: 200,
        essential: false,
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

  const smoothDrivers = useSmoothDriverLocations(locations);

  const selectedDriver = useMemo(
    () => smoothDrivers.find(d => d.driverId === selectedDriverId) || null,
    [smoothDrivers, selectedDriverId]
  );

  useEffect(() => {
    if (!selectedDriverId && smoothDrivers.length > 0) {
      const firstDriver = smoothDrivers[0];
      setFlyTarget({ latitude: firstDriver.targetLat, longitude: firstDriver.targetLng });
      setSelectedDriverId(firstDriver.driverId);
    }
  }, [smoothDrivers, selectedDriverId]);

  const handleDriverClick = useCallback((driverId: string) => {
    const driver = smoothDrivers.find(d => d.driverId === driverId);
    if (driver) {
      setFlyTarget({ latitude: driver.targetLat, longitude: driver.targetLng });
      setSelectedDriverId(driverId);
      setViewMode('chase3d');
    }
  }, [smoothDrivers]);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'top') {
      if (selectedDriver) {
        setFlyTarget({ latitude: selectedDriver.targetLat, longitude: selectedDriver.targetLng });
      }
    } else {
      setFlyTarget(null);
    }
  }, [selectedDriver]);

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
          {smoothDrivers.length} driver{smoothDrivers.length !== 1 ? 's' : ''}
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
            <CameraController
              flyTarget={flyTarget}
              cameraMode={cameraMode}
              selectedDriverId={selectedDriverId}
              selectedDriverLat={selectedDriver?.displayLat ?? null}
              selectedDriverLng={selectedDriver?.displayLng ?? null}
              selectedDriverHeading={selectedDriver?.displayHeading ?? null}
            />

            {smoothDrivers.map((driver) => (
              <MapMarker
                key={driver.driverId}
                longitude={driver.displayLng}
                latitude={driver.displayLat}
                onClick={() => handleDriverClick(driver.driverId)}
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
                        transform: viewMode === 'top' ? `rotate(${driver.displayHeading}deg)` : undefined,
                        transformOrigin: 'center center',
                        transition: 'transform 0.1s linear',
                      }}
                    >
                      <TruckMarker3D 
                        size={128} 
                        perspective={viewMode === 'chase3d' ? 'back' : undefined}
                      />
                    </div>
                  </div>
                </MarkerContent>
                <MarkerPopup>
                  <div className="text-sm leading-relaxed min-w-[200px]">
                    <p className="font-semibold text-base mb-2">{driver.driverName}</p>
                    <div className="grid grid-cols-[80px_1fr] gap-y-1 text-xs">
                      <span className="text-muted-foreground">Lat</span>
                      <span className="font-mono tabular-nums">{driver.displayLat.toFixed(6)}</span>
                      <span className="text-muted-foreground">Lng</span>
                      <span className="font-mono tabular-nums">{driver.displayLng.toFixed(6)}</span>
                      <span className="text-muted-foreground">Heading</span>
                      <span className="font-mono tabular-nums">{driver.displayHeading.toFixed(0)}°</span>
                      {driver.speed !== null && (
                        <>
                          <span className="text-muted-foreground">Speed</span>
                          <span className="font-mono tabular-nums">{(driver.speed * 3.6).toFixed(1)} km/h</span>
                        </>
                      )}
                    </div>
                    {driver.driverId === selectedDriverId && (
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
              {smoothDrivers.length === 0 && (
                <p className="text-xs text-muted-foreground/40">No drivers online</p>
              )}
              {smoothDrivers.map((driver) => {
                const hue = hashToHue(driver.driverId);
                return (
                  <button
                    key={driver.driverId}
                    onClick={() => handleDriverClick(driver.driverId)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-accent transition-colors mb-1',
                      selectedDriverId === driver.driverId && 'bg-accent'
                    )}
                  >
                    {driver.photoUrl ? (
                      <img
                        src={driver.photoUrl}
                        alt={driver.driverName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: `hsl(${hue}, 55%, 50%)` }}
                      >
                        {getInitials(driver.driverName)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{driver.driverName}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {driver.speed !== null ? `${(driver.speed * 3.6).toFixed(0)} km/h` : '—'}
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
            {selectedDriver ? selectedDriver.displayHeading.toFixed(0) : '—'}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">°</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Position</p>
          <p className="text-xl font-extrabold tabular-nums text-muted-foreground">
            {selectedDriver
              ? `${selectedDriver.displayLat.toFixed(4)}, ${selectedDriver.displayLng.toFixed(4)}`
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
