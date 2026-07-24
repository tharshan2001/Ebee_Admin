import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking } from '@/hooks/useDriverTracking';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PlayIcon, PauseIcon } from 'lucide-react';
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

const TILE_STYLES = {
  default: undefined,
  openstreetmap: 'https://tiles.openfreemap.org/styles/bright',
  openstreetmap3d: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

type TileStyle = keyof typeof TILE_STYLES;

const SRI_LANKA_CENTER: [number, number] = [80.7718, 7.8731];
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

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function TruckIcon({ heading = 0 }: { heading?: number }) {
  return (
    <div
      className="relative w-10 h-10"
      style={{ transform: `rotate(${heading}deg)` }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <rect x="8" y="12" width="24" height="16" rx="2" fill="#FF5A1F" />
          <rect x="8" y="8" width="12" height="8" rx="1" fill="#FF5A1F" />
          <rect x="8" y="8" width="12" height="5" rx="1" fill="#1B2733" opacity="0.6" />
          <circle cx="12" cy="30" r="4" fill="#232323" />
          <circle cx="28" cy="30" r="4" fill="#232323" />
          <circle cx="12" cy="30" r="2" fill="#FF5A1F" />
          <circle cx="28" cy="30" r="2" fill="#FF5A1F" />
          <rect x="22" y="14" width="8" height="6" rx="1" fill="#FFF3B0" opacity="0.8" />
        </svg>
      </div>
      <div
        className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-400 animate-pulse"
        style={{ boxShadow: '0 0 8px 2px rgba(255,176,32,0.6)' }}
      />
    </div>
  );
}

function MapController({
  locations,
  flyTarget,
  simulating,
  demoLat,
  demoLng,
}: {
  locations: { driverId: string; latitude: number; longitude: number }[];
  flyTarget: { latitude: number; longitude: number } | null;
  simulating: boolean;
  demoLat: number;
  demoLng: number;
}) {
  const { map, isLoaded } = useMap();
  const prevDriverIds = useRef<string>('');

  useEffect(() => {
    if (!map || !isLoaded) return;

    if (flyTarget) {
      map.flyTo({
        center: [flyTarget.longitude, flyTarget.latitude],
        zoom: 16,
        duration: 1000,
      });
      return;
    }

    const ids = locations.map((l) => l.driverId).sort().join(',');
    if (ids === prevDriverIds.current) return;
    prevDriverIds.current = ids;

    if (locations.length === 0 && !simulating) return;

    const lats = simulating ? [demoLat] : locations.map((l) => l.latitude);
    const lngs = simulating ? [demoLng] : locations.map((l) => l.longitude);

    map.flyTo({
      center: [lngs[0], lats[0]],
      zoom: 15,
      duration: 1000,
    });
  }, [locations, flyTarget, map, isLoaded, simulating, demoLat, demoLng]);

  return null;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [tileStyle, setTileStyle] = useState<TileStyle>('openstreetmap3d');
  const [simulating, setSimulating] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ latitude: number; longitude: number } | null>(null);
  const [demoLat, setDemoLat] = useState(6.9271);
  const [demoLng, setDemoLng] = useState(79.8612);
  const [hudSpeed, setHudSpeed] = useState(0);
  const [hudHeading, setHudHeading] = useState('N');
  const [statPing, setStatPing] = useState('—');
  const mapRef = useRef<MapRef>(null);
  const selectedStyle = TILE_STYLES[tileStyle];
  const is3D = tileStyle === 'openstreetmap3d';

  const selectedDriver = useMemo(
    () => locations.find(l => l.driverId === selectedDriverId) || null,
    [locations, selectedDriverId]
  );

  const demoRoute = useMemo(() => {
    const baseLat = 6.9271;
    const baseLng = 79.8612;
    const pts: { lat: number; lng: number }[] = [];
    const N = 40;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = 0.002 + Math.sin(a * 3) * 0.0005;
      pts.push({
        lat: baseLat + Math.sin(a) * r,
        lng: baseLng + Math.cos(a) * r * 1.4,
      });
    }
    return pts;
  }, []);

  const handleDriverClick = useCallback((loc: {
    driverId: string;
    driverName: string;
    latitude: number;
    longitude: number;
  }) => {
    setFlyTarget({ latitude: loc.latitude, longitude: loc.longitude });
    setSelectedDriverId(loc.driverId);
  }, []);

  useEffect(() => {
    if (!is3D) return;
    mapRef.current?.easeTo({ pitch: is3D ? 60 : 0, duration: 500 });
  }, [is3D]);

  useEffect(() => {
    if (!simulating) return;

    const interval = setInterval(() => {
      setDemoLat(demoRoute[0].lat);
      setDemoLng(demoRoute[0].lng);
    }, 2000);

    let idx = 0;
    const updateDemo = () => {
      const fix = demoRoute[idx % demoRoute.length];
      setDemoLat(fix.lat);
      setDemoLng(fix.lng);
      idx++;
    };

    updateDemo();
    const demoInterval = setInterval(updateDemo, 2000);

    return () => {
      clearInterval(interval);
      clearInterval(demoInterval);
    };
  }, [simulating, demoRoute]);

  useEffect(() => {
    if (!selectedDriver) return;
    setFlyTarget({ latitude: selectedDriver.latitude, longitude: selectedDriver.longitude });
  }, [selectedDriver]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-4 px-4 py-2 border-b shrink-0 bg-white/80">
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

      <div className="flex-1 relative flex">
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

            <MapController
              locations={locations}
              flyTarget={flyTarget}
              simulating={simulating}
              demoLat={demoLat}
              demoLng={demoLng}
            />

            {(simulating ? [{ driverId: 'demo-driver', driverName: 'Demo Driver', latitude: demoLat, longitude: demoLng, accuracy: null, bearing: null, speed: null, recordedAt: new Date().toISOString() }] : locations).map((loc) => {
              const hue = hashToHue(loc.driverId);
              return (
                <MapMarker
                  key={loc.driverId}
                  longitude={loc.longitude}
                  latitude={loc.latitude}
                  onClick={() => handleDriverClick(loc)}
                  rotation={loc.bearing || 0}
                  rotationAlignment="map"
                  pitchAlignment="map"
                >
                  <MarkerContent>
                    <TruckIcon heading={loc.bearing || 0} />
                    <MarkerLabel position="bottom">
                      {loc.driverName}
                    </MarkerLabel>
                  </MarkerContent>
                  <MarkerTooltip>
                    {loc.driverName} — {timeAgo(loc.recordedAt)}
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
                          Heading: {loc.bearing.toFixed(0)}°
                        </p>
                      )}
                      <p className="text-muted-foreground mt-1">
                        Updated: {timeAgo(loc.recordedAt)}
                      </p>
                    </div>
                  </MarkerPopup>
                </MapMarker>
              );
            })}
          </Map>
        </div>

        <div
          className={cn(
            'h-full bg-white/90 backdrop-blur-md border-r transition-all duration-300 overflow-y-auto shrink-0',
            sidebarOpen ? 'w-56 opacity-100' : 'w-0 opacity-0 overflow-hidden'
          )}
        >
          {sidebarOpen && (
            <div className="p-3 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                Active Drivers
              </p>
              {locations.length === 0 && !simulating && (
                <p className="text-xs text-muted-foreground/40">No drivers online</p>
              )}
              {(simulating ? [{ driverId: 'demo-driver', driverName: 'Demo Driver', latitude: demoLat, longitude: demoLng, accuracy: null, bearing: null, speed: null, recordedAt: new Date().toISOString() }] : locations).map(loc => {
                const hue = hashToHue(loc.driverId);
                return (
                  <button
                    key={loc.driverId}
                    onClick={() => handleDriverClick(loc)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-accent transition-colors',
                      selectedDriverId === loc.driverId && 'bg-accent'
                    )}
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
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 py-3 border-t bg-white/80 shrink-0">
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Speed</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver?.speed?.toFixed(0) || '0'}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">km/h</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Heading</p>
          <p className="text-xl font-extrabold tabular-nums">
            {selectedDriver?.bearing?.toFixed(0) || '—'}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">°</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Last ping</p>
          <p className="text-xl font-extrabold tabular-nums text-muted-foreground">
            {selectedDriver ? timeAgo(selectedDriver.recordedAt) : statPing}
          </p>
        </div>
      </div>
    </div>
  );
}
