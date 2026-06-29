import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Map,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MarkerTooltip,
  MarkerLabel,
  MapControls,
  useMap,
  type MapRef,
} from '@/components/ui/map';
import { useDriverTracking } from '../hooks/useDriverTracking';

const TILE_STYLES = {
  default: undefined,
  openstreetmap: 'https://tiles.openfreemap.org/styles/bright',
  openstreetmap3d: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

type TileStyle = keyof typeof TILE_STYLES;

const SRI_LANKA_CENTER: [number, number] = [80.7718, 7.8731];
const DEFAULT_ZOOM = 8;

function hashToHue(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return ((hash % 360) + 360) % 360;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return formatTime(iso);
}

function MapController({
  locations,
  flyTarget,
}: {
  locations: { driverId: string; latitude: number; longitude: number }[];
  flyTarget: { latitude: number; longitude: number } | null;
}) {
  const { map, isLoaded } = useMap();
  const prevDriverIds = useRef<string>('');

  useEffect(() => {
    if (!map || !isLoaded) return;

    if (flyTarget) {
      map.flyTo({
        center: [flyTarget.longitude, flyTarget.latitude],
        zoom: 14,
        duration: 1000,
      });
      return;
    }

    const ids = locations.map((l) => l.driverId).sort().join(',');
    if (ids === prevDriverIds.current) return;
    prevDriverIds.current = ids;

    if (locations.length === 0) return;
    if (locations.length === 1) {
      map.flyTo({
        center: [locations[0].longitude, locations[0].latitude],
        zoom: 14,
        duration: 1000,
      });
      return;
    }

    const lngs = locations.map((l) => l.longitude);
    const lats = locations.map((l) => l.latitude);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 50, maxZoom: 14 },
    );
  }, [locations, flyTarget, map, isLoaded]);

  return null;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [flyTarget, setFlyTarget] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [tileStyle, setTileStyle] = useState<TileStyle>('default');
  const mapRef = useRef<MapRef>(null);
  const selectedStyle = TILE_STYLES[tileStyle];
  const is3D = tileStyle === 'openstreetmap3d';

  useEffect(() => {
    mapRef.current?.easeTo({ pitch: is3D ? 60 : 0, duration: 500 });
  }, [is3D]);

  const handleDriverClick = useCallback((loc: {
    driverId: string;
    driverName: string;
    latitude: number;
    longitude: number;
  }) => {
    setFlyTarget({ latitude: loc.latitude, longitude: loc.longitude });
  }, []);

  return (
    <div className="flex flex-col h-full relative">
      {/* Top bar */}
      <div className="flex items-center gap-4 px-4 py-2 bg-white/80 backdrop-blur-sm border-b shrink-0">
        <button
          onClick={() => setSidebarOpen((o) => !o)}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          {sidebarOpen ? 'Hide' : 'Show'} Drivers
        </button>
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              connected ? 'bg-green-500 animate-pulse' : 'bg-red-400'
            }`}
          />
          <span className="text-sm font-medium text-gray-700">
            {connected ? 'Live' : 'Disconnected'}
          </span>
        </div>
        <span className="text-sm text-muted-foreground">
          {locations.length} driver{locations.length !== 1 ? 's' : ''} active
        </span>
        <div className="ml-auto">
          <select
            value={tileStyle}
            onChange={(e) => setTileStyle(e.target.value as TileStyle)}
            className="bg-background text-foreground rounded-md border px-2 py-1 text-xs font-medium shadow-sm"
          >
            <option value="default">Default (Carto)</option>
            <option value="openstreetmap">OpenStreetMap</option>
            <option value="openstreetmap3d">OpenStreetMap 3D</option>
          </select>
        </div>
      </div>

      {/* Map + Sidebar */}
      <div className="flex-1 relative flex">
        {/* Driver list sidebar */}
        <div
          className={`h-full bg-white/90 backdrop-blur-md border-r transition-all duration-300 overflow-y-auto shrink-0 ${
            sidebarOpen ? 'w-56 opacity-100' : 'w-0 opacity-0 overflow-hidden'
          }`}
        >
          {sidebarOpen && (
            <div className="p-3 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                Active Drivers
              </p>
              {locations.length === 0 && (
                <p className="text-xs text-muted-foreground/40">No drivers online</p>
              )}
              {locations.map((loc) => {
                const hue = hashToHue(loc.driverId);
                return (
                  <button
                    key={loc.driverId}
                    onClick={() => handleDriverClick(loc)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-accent transition-colors"
                  >
                    {loc.photoUrl ? (
                      <img
                        src={loc.photoUrl}
                        alt={loc.driverName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: `hsl(${hue}, 55%, 50%)` }}
                      >
                        {getInitials(loc.driverName)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{loc.driverName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {timeAgo(loc.recordedAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Map */}
        <div className="flex-1 relative">
          <Map
            ref={mapRef}
            center={SRI_LANKA_CENTER}
            zoom={DEFAULT_ZOOM}
            className="h-full w-full"
            styles={
              selectedStyle
                ? { light: selectedStyle, dark: selectedStyle }
                : undefined
            }
          >
            <MapControls showZoom showCompass />
            <MapController locations={locations} flyTarget={flyTarget} />
            {locations.map((loc) => {
              const hue = hashToHue(loc.driverId);
              return (
                <MapMarker
                  key={loc.driverId}
                  longitude={loc.longitude}
                  latitude={loc.latitude}
                >
                  <MarkerContent>
                    {loc.photoUrl ? (
                      <img
                        src={loc.photoUrl}
                        alt={loc.driverName}
                        className="w-9 h-9 rounded-full border-2 border-white shadow-lg object-cover"
                      />
                    ) : (
                      <div
                        className="flex items-center justify-center w-9 h-9 rounded-full border-2 border-white shadow-lg text-white text-xs font-bold"
                        style={{ backgroundColor: `hsl(${hue}, 55%, 50%)` }}
                      >
                        {getInitials(loc.driverName)}
                      </div>
                    )}
                    <MarkerLabel position="bottom">
                      {loc.driverName}
                    </MarkerLabel>
                  </MarkerContent>
                  <MarkerTooltip>
                    {loc.driverName} — {formatTime(loc.recordedAt)}
                  </MarkerTooltip>
                  <MarkerPopup>
                    <div className="text-sm leading-relaxed min-w-[180px]">
                      <p className="font-semibold text-base mb-1">{loc.driverName}</p>
                      <p className="text-muted-foreground">
                        Lat: {loc.latitude.toFixed(5)}
                        <br />
                        Lng: {loc.longitude.toFixed(5)}
                      </p>
                      {loc.speed !== null && (
                        <p className="text-muted-foreground">
                          Speed: {loc.speed.toFixed(1)} m/s
                        </p>
                      )}
                      {loc.bearing !== null && (
                        <p className="text-muted-foreground">
                          Bearing: {loc.bearing.toFixed(0)}°
                        </p>
                      )}
                      {loc.accuracy !== null && (
                        <p className="text-muted-foreground">
                          Accuracy: ±{loc.accuracy.toFixed(1)}m
                        </p>
                      )}
                      <p className="text-muted-foreground mt-1">
                        Updated: {formatTime(loc.recordedAt)}
                      </p>
                    </div>
                  </MarkerPopup>
                </MapMarker>
              );
            })}
          </Map>
        </div>
      </div>
    </div>
  );
}
