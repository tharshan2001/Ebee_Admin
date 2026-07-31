import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking } from '@/hooks/useDriverTracking';
import { cn } from '@/lib/utils';
import {
  Map as MapContainer,
  MapControls,
  useMap,
} from '@/components/ui/map';
import maplibregl from 'maplibre-gl';

const TILE_STYLES = {
  default: undefined,
  openstreetmap: 'https://tiles.openfreemap.org/styles/bright',
  openstreetmap3d: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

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

interface DriverWithPosition {
  driverId: string;
  driverName: string;
  photoUrl?: string;
  lat: number;
  lng: number;
  heading: number;
  seq: number;
  speed: number | null;
  accuracy: number | null;
}

interface MarkerData {
  marker: maplibregl.Marker;
  display: { lat: number; lng: number; heading: number };
  element: HTMLDivElement;
}

function DriverMarkers({
  drivers,
  viewMode,
  onDriverClick,
}: {
  drivers: DriverWithPosition[];
  viewMode: ViewMode;
  onDriverClick: (driverId: string) => void;
}) {
  const { map, isLoaded } = useMap();
  const markersRef = useRef<Map<string, MarkerData>>(new Map());
  const targetsRef = useRef<Map<string, { lat: number; lng: number; heading: number }>>(new Map());
  const rafRef = useRef<number | null>(null);
  const viewModeRef = useRef<ViewMode>(viewMode);
  const onDriverClickRef = useRef(onDriverClick);

  useEffect(() => {
    viewModeRef.current = viewMode;
    onDriverClickRef.current = onDriverClick;
  }, [viewMode, onDriverClick]);

  useEffect(() => {
    if (!map || !isLoaded) return;

    const targets = targetsRef.current;
    const markers = markersRef.current;

    drivers.forEach(driver => {
      targets.set(driver.driverId, { lat: driver.lat, lng: driver.lng, heading: driver.heading });

      if (!markers.has(driver.driverId)) {
        const wrapper = document.createElement('div');
        wrapper.style.position = 'relative';
        wrapper.style.width = '128px';
        wrapper.style.height = '128px';
        wrapper.style.marginLeft = '-64px';
        wrapper.style.marginTop = '-64px';
        wrapper.style.cursor = 'pointer';

        const content = document.createElement('div');
        content.style.position = 'absolute';
        content.style.top = '0';
        content.style.left = '0';
        content.style.width = '100%';
        content.style.height = '100%';
        content.style.display = 'flex';
        content.style.alignItems = 'center';
        content.style.justifyContent = 'center';
        wrapper.appendChild(content);

        const shadowRoot = wrapper.attachShadow({ mode: 'open' });
        const style = document.createElement('style');
        style.textContent = `
          :host { display: block; }
          .truck-container { width: 128px; height: 128px; }
        `;
        shadowRoot.appendChild(style);

        const container = document.createElement('div');
        container.className = 'truck-container';
        shadowRoot.appendChild(container);

        const hue = hashToHue(driver.driverId);
        container.innerHTML = `
          <svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" style="width:128px;height:128px">
            <defs>
              <linearGradient id="body-${driver.driverId.slice(0,8)}" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" style="stop-color:hsl(${hue}, 60%, 50%)"/>
                <stop offset="100%" style="stop-color:hsl(${hue}, 60%, 35%)"/>
              </linearGradient>
            </defs>
            <rect x="24" y="36" width="80" height="52" rx="8" fill="url(#body-${driver.driverId.slice(0,8)})" stroke="hsl(${hue}, 40%, 25%)" stroke-width="3"/>
            <rect x="32" y="44" width="24" height="16" rx="3" fill="rgba(255,255,255,0.3)"/>
            <rect x="72" y="44" width="24" height="16" rx="3" fill="rgba(255,255,255,0.3)"/>
            <rect x="20" y="56" width="12" height="24" rx="4" fill="hsl(${hue}, 40%, 25%)"/>
            <circle cx="36" cy="92" r="12" fill="hsl(${hue}, 40%, 25%)" stroke="#333" stroke-width="2"/>
            <circle cx="92" cy="92" r="12" fill="hsl(${hue}, 40%, 25%)" stroke="#333" stroke-width="2"/>
            <circle cx="36" cy="92" r="5" fill="#666"/>
            <circle cx="92" cy="92" r="5" fill="#666"/>
            <polygon points="64,8 84,36 44,36" fill="hsl(${hue}, 70%, 55%)" stroke="hsl(${hue}, 40%, 35%)" stroke-width="2"/>
          </svg>
        `;

        wrapper.addEventListener('click', () => {
          onDriverClickRef.current(driver.driverId);
        });

        const marker = new maplibregl.Marker({ element: wrapper, anchor: 'center' })
          .setLngLat([driver.lng, driver.lat])
          .addTo(map);

        markers.set(driver.driverId, {
          marker,
          display: { lat: driver.lat, lng: driver.lng, heading: driver.heading },
          element: wrapper,
        });
      }
    });

    const removeIds = Array.from(markers.keys()).filter(id => !drivers.find(d => d.driverId === id));
    removeIds.forEach(id => {
      markers.get(id)?.marker.remove();
      markers.delete(id);
      targets.delete(id);
    });

    if (rafRef.current === null) {
      const animate = () => {
        const targets = targetsRef.current;
        const markers = markersRef.current;
        let anyMoved = false;

        markers.forEach((data, driverId) => {
          const target = targets.get(driverId);
          if (!target) return;

          const latDiff = Math.abs(data.display.lat - target.lat);
          const lngDiff = Math.abs(data.display.lng - target.lng);
          const headingDiff = Math.abs(data.display.heading - target.heading);

          if (latDiff > 0.0000001 || lngDiff > 0.0000001 || headingDiff > 0.1) {
            anyMoved = true;
            data.display.lat += (target.lat - data.display.lat) * 0.08;
            data.display.lng += (target.lng - data.display.lng) * 0.08;
            data.display.heading += (target.heading - data.display.heading) * 0.1;

            data.marker.setLngLat([data.display.lng, data.display.lat]);

            const svg = data.element.querySelector('svg');
            if (svg) {
              const rotation = viewModeRef.current === 'top' ? data.display.heading : 0;
              svg.style.transform = `rotate(${rotation}deg)`;
              svg.style.transformOrigin = 'center center';
            }
          }
        });

        if (anyMoved) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          rafRef.current = null;
        }
      };
      rafRef.current = requestAnimationFrame(animate);
    }
  }, [drivers, map, isLoaded]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return null;
}

function CameraController({
  flyTarget,
  cameraMode,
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
    if (cameraMode !== 'chase' || selectedDriverLat == null || selectedDriverLng == null) {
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
  }, [cameraMode, map, isLoaded, selectedDriverLat, selectedDriverLng, selectedDriverHeading]);

  return null;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('chase3d');
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ latitude: number; longitude: number } | null>(null);

  const cameraMode: CameraMode = viewMode === 'chase3d' ? 'chase' : 'top';
  const selectedStyle = TILE_STYLES[viewMode === 'chase3d' ? 'openstreetmap3d' : 'openstreetmap'];

  const driversWithPosition = useMemo((): DriverWithPosition[] => {
    return locations.map(loc => ({
      driverId: loc.driverId,
      driverName: loc.driverName,
      photoUrl: loc.photoUrl,
      lat: loc.latitude,
      lng: loc.longitude,
      heading: loc.bearing ?? 0,
      seq: loc.seq,
      speed: loc.speed,
      accuracy: loc.accuracy,
    }));
  }, [locations]);

  const selectedDriver = useMemo(
    () => driversWithPosition.find(d => d.driverId === selectedDriverId) || null,
    [driversWithPosition, selectedDriverId]
  );

  useEffect(() => {
    if (!selectedDriverId && driversWithPosition.length > 0) {
      const firstDriver = driversWithPosition[0];
      setFlyTarget({ latitude: firstDriver.lat, longitude: firstDriver.lng });
      setSelectedDriverId(firstDriver.driverId);
    }
  }, [driversWithPosition, selectedDriverId]);

  const handleDriverClick = useCallback((driverId: string) => {
    const driver = driversWithPosition.find(d => d.driverId === driverId);
    if (driver) {
      setFlyTarget({ latitude: driver.lat, longitude: driver.lng });
      setSelectedDriverId(driverId);
      setViewMode('chase3d');
    }
  }, [driversWithPosition]);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'top') {
      if (selectedDriver) {
        setFlyTarget({ latitude: selectedDriver.lat, longitude: selectedDriver.lng });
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
          {driversWithPosition.length} driver{driversWithPosition.length !== 1 ? 's' : ''}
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
              selectedDriverLat={selectedDriver?.lat ?? null}
              selectedDriverLng={selectedDriver?.lng ?? null}
              selectedDriverHeading={selectedDriver?.heading ?? null}
            />
            <DriverMarkers
              drivers={driversWithPosition}
              viewMode={viewMode}
              onDriverClick={handleDriverClick}
            />
          </MapContainer>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 bg-white/95 backdrop-blur-md rounded-xl border px-4 py-3 shadow-lg">
            <div className="grid grid-cols-4 gap-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Speed</p>
                <p className="text-xl font-extrabold tabular-nums">
                  {selectedDriver && selectedDriver.speed !== null
                    ? (selectedDriver.speed * 3.6).toFixed(0)
                    : '0'}
                  <span className="text-xs font-semibold text-muted-foreground ml-0.5">km/h</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Heading</p>
                <p className="text-xl font-extrabold tabular-nums">
                  {selectedDriver ? selectedDriver.heading.toFixed(0) : '—'}
                  <span className="text-xs font-semibold text-muted-foreground ml-0.5">°</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Position</p>
                <p className="text-xl font-extrabold tabular-nums text-muted-foreground">
                  {selectedDriver
                    ? `${selectedDriver.lat.toFixed(4)}, ${selectedDriver.lng.toFixed(4)}`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Accuracy</p>
                <p className="text-xl font-extrabold tabular-nums">
                  {selectedDriver && selectedDriver.accuracy !== null
                    ? `±${selectedDriver.accuracy.toFixed(0)}`
                    : '—'}
                  {selectedDriver && selectedDriver.accuracy !== null && (
                    <span className="text-xs font-semibold text-muted-foreground ml-0.5">m</span>
                  )}
                </p>
              </div>
            </div>
          </div>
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
              {driversWithPosition.length === 0 && (
                <p className="text-xs text-muted-foreground/40">No drivers online</p>
              )}
              {driversWithPosition.map((driver) => {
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
    </div>
  );
}
