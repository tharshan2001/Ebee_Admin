import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useDriverTracking } from '@/hooks/tracking/useDriverTracking';
import { useTripOrderMarkers } from '@/hooks/tracking/useTripOrderMarkers';
import { cn } from '@/lib/utils';
import {
  Map as MapContainer,
  MapControls,
  useMap,
} from '@/components/ui/map';
import { MapController } from '@/components/tracking/MapController';
import { renderTruckToDataUrl } from '@/components/tracking/TruckMarker3D';
import { renderPackageBoxToDataUrl } from '@/components/tracking/PackageBoxMarker';
import type { TripOrderMarker } from '@/types';
import maplibregl from 'maplibre-gl';

const ORDER_ICON_SIZE = 40;

const TILE_STYLES = {
  default: undefined,
  openstreetmap: 'https://tiles.openfreemap.org/styles/bright',
  openstreetmap3d: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

type ViewMode = 'chase3d' | 'top';

const VIEW_MODE_OPTIONS: { value: ViewMode; label: string; description: string }[] = [
  { value: 'chase3d', label: 'Chase (3D)', description: 'OpenFreeMap 3D — follows behind the selected driver with bearing lock' },
  { value: 'top', label: 'Top (2D)', description: 'OpenFreeMap — bird\'s eye view, north-up' },
];

const SRI_LANKA_CENTER: [number, number] = [79.8612, 6.9271];
const DEFAULT_ZOOM = 7;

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
  prev: { lat: number; lng: number; heading: number };
  curr: { lat: number; lng: number; heading: number };
  animationStartTime: number;
  duration: number;
  element: HTMLDivElement;
  img: HTMLImageElement;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = to - from;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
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
  const rafRef = useRef<number | null>(null);
  const viewModeRef = useRef<ViewMode>(viewMode);
  const onDriverClickRef = useRef(onDriverClick);

  useEffect(() => {
    viewModeRef.current = viewMode;
    onDriverClickRef.current = onDriverClick;
  }, [viewMode, onDriverClick]);

  useEffect(() => {
    if (!map || !isLoaded) return;

    const markers = markersRef.current;
    const now = performance.now();

    drivers.forEach(driver => {
      const existing = markers.get(driver.driverId);

      if (existing) {
        existing.prev = { ...existing.display };
        existing.curr = { lat: driver.lat, lng: driver.lng, heading: driver.heading };
        existing.animationStartTime = now;
        existing.duration = 3200;
      } else {
        const wrapper = document.createElement('div');
        wrapper.style.position = 'relative';
        wrapper.style.width = '128px';
        wrapper.style.height = '128px';
        wrapper.style.marginLeft = '-64px';
        wrapper.style.marginTop = '-64px';
        wrapper.style.cursor = 'pointer';

        const img = document.createElement('img');
        img.src = renderTruckToDataUrl(128, viewMode === 'chase3d' ? 'back' : 'top');
        img.alt = driver.driverName;
        img.style.width = '128px';
        img.style.height = '128px';
        img.style.display = 'block';
        img.style.transform = `rotate(${driver.heading}deg)`;
        img.style.transformOrigin = 'center center';
        wrapper.appendChild(img);

        wrapper.addEventListener('click', () => {
          onDriverClickRef.current(driver.driverId);
        });

        const marker = new maplibregl.Marker({ element: wrapper, anchor: 'center' })
          .setLngLat([driver.lng, driver.lat])
          .addTo(map);

        markers.set(driver.driverId, {
          marker,
          display: { lat: driver.lat, lng: driver.lng, heading: driver.heading },
          prev: { lat: driver.lat, lng: driver.lng, heading: driver.heading },
          curr: { lat: driver.lat, lng: driver.lng, heading: driver.heading },
          animationStartTime: now,
          duration: 3200,
          element: wrapper,
          img,
        });
      }
    });

    const removeIds = Array.from(markers.keys()).filter(id => !drivers.find(d => d.driverId === id));
    removeIds.forEach(id => {
      markers.get(id)?.marker.remove();
      markers.delete(id);
    });

    if (rafRef.current === null) {
      const animate = () => {
        const markers = markersRef.current;
        const now = performance.now();

        markers.forEach((data, driverId) => {
          const elapsed = now - data.animationStartTime;
          const t = Math.min(elapsed / data.duration, 1);
          const eased = t;

          data.display.lat = data.prev.lat + (data.curr.lat - data.prev.lat) * eased;
          data.display.lng = data.prev.lng + (data.curr.lng - data.prev.lng) * eased;
          const headingDiff = shortestAngleDiff(data.prev.heading, data.curr.heading);
          data.display.heading = data.prev.heading + headingDiff * eased;

          data.marker.setLngLat([data.display.lng, data.display.lat]);
          const rotation = viewModeRef.current === 'top' 
            ? (data.display.heading + 180) % 360 
            : 0;
          data.img.style.transform = `rotate(${rotation}deg)`;
        });

        rafRef.current = requestAnimationFrame(animate);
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

  useEffect(() => {
    if (!map || !isLoaded) return;

    const perspective = viewMode === 'chase3d' ? 'back' : 'top';

    markersRef.current.forEach(data => {
      data.img.src = renderTruckToDataUrl(128, perspective);
    });
  }, [viewMode, map, isLoaded]);

  return null;
}

function OrderMarkers({
  geocodedMarkers,
}: {
  geocodedMarkers: Array<{ marker: TripOrderMarker; coords: [number, number]; geocoded: boolean }>;
}) {
  const { map, isLoaded } = useMap();
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [imagesReady, setImagesReady] = useState(false);

  const packageImages = useMemo(() => ({
    pending: renderPackageBoxToDataUrl(ORDER_ICON_SIZE, false, false),
    delivered: renderPackageBoxToDataUrl(ORDER_ICON_SIZE, true, false),
    failed: renderPackageBoxToDataUrl(ORDER_ICON_SIZE, false, true),
  }), []);

  useEffect(() => {
    if (!map || !isLoaded) return;

    let cancelled = false;
    const imgNames = ['pkg-pending', 'pkg-delivered', 'pkg-failed'];
    const imgUrls = [packageImages.pending, packageImages.delivered, packageImages.failed];

    console.log('[OrderMarkers] Loading images...', imgUrls);
    Promise.all(imgUrls.map((url, i) => new Promise<void>((resolve) => {
      (map.loadImage(url) as Promise<unknown>).then((img) => {
        if (cancelled || !img) { console.warn('[OrderMarkers] Image null:', imgNames[i]); resolve(); return; }
        console.log('[OrderMarkers] Loaded image:', imgNames[i], img);
        if (!map.hasImage(imgNames[i])) {
          if (img instanceof HTMLImageElement) {
            const c = document.createElement('canvas');
            c.width = (img as HTMLImageElement).width;
            c.height = (img as HTMLImageElement).height;
            const ctx = c.getContext('2d')!;
            ctx.drawImage(img as HTMLImageElement, 0, 0);
            const imageData = ctx.getImageData(0, 0, c.width, c.height);
            map.addImage(imgNames[i], imageData, { pixelRatio: 1 });
            console.log('[OrderMarkers] Added image:', imgNames[i]);
          } else if (img instanceof ImageData) {
            map.addImage(imgNames[i], img, { pixelRatio: 1 });
            console.log('[OrderMarkers] Added ImageData:', imgNames[i]);
          } else {
            console.warn('[OrderMarkers] Unknown image type:', img, imgNames[i]);
            resolve();
          }
        }
        resolve();
      }).catch((err) => { console.warn('[OrderMarkers] loadImage error:', err); resolve(); });
    }))).then(() => {
      if (!cancelled) {
        console.log('[OrderMarkers] All images loaded, setting imagesReady=true');
        setImagesReady(true);
      }
    });

    return () => {
      cancelled = true;
      setImagesReady(false);
    };
  }, [map, isLoaded]);

  useEffect(() => {
    console.log('[OrderMarkers] markers effect running, imagesReady=', imagesReady, 'geocodedMarkers=', geocodedMarkers.length);
    if (!map || !isLoaded || !imagesReady) return;

    if (map.getLayer('order-labels-layer')) map.removeLayer('order-labels-layer');
    if (map.getLayer('order-markers-layer')) map.removeLayer('order-markers-layer');
    if (map.getSource('order-markers')) map.removeSource('order-markers');

    const geojson = {
      type: 'FeatureCollection' as const,
      features: geocodedMarkers.map((g, idx) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: g.coords,
        },
        properties: {
          seq: String(idx + 1),
          status: g.marker.deliveryStatus ?? 'PENDING',
          geocoded: g.geocoded ? '1' : '0',
        },
      })),
    };

    console.log('[OrderMarkers] geojson:', JSON.stringify(geojson));
    if (geojson.features.length === 0) return;

    map.addSource('order-markers', {
      type: 'geojson',
      data: geojson,
    });

    map.addLayer({
      id: 'order-markers-layer',
      type: 'symbol',
      source: 'order-markers',
      layout: {
        'icon-image': [
          'case',
          ['==', ['get', 'status'], 'DELIVERED'], 'pkg-delivered',
          ['==', ['get', 'status'], 'FAILED'], 'pkg-failed',
          'pkg-pending'
        ],
        'icon-size': 1.0,
        'icon-anchor': 'center',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
      paint: {
        'icon-opacity': [
          'case',
          ['==', ['get', 'geocoded'], '1'], 1,
          0.5
        ],
      },
    });

    map.addLayer({
      id: 'order-labels-layer',
      type: 'symbol',
      source: 'order-markers',
      layout: {
        'text-field': ['get', 'seq'],
        'text-size': 11,
        'text-font': ['Open Sans Bold'],
        'text-anchor': 'center',
        'text-allow-overlap': true,
        'text-ignore-placement': true,
        'text-offset': [0, 0],
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.5,
      },
    });

    console.log('[OrderMarkers] Layers added, markers:', map.getLayer('order-markers-layer') ? 'OK' : 'MISSING', 'labels:', map.getLayer('order-labels-layer') ? 'OK' : 'MISSING');

    if (!popupRef.current) {
      popupRef.current = new maplibregl.Popup({
        closeButton: true,
        closeOnClick: false,
        maxWidth: '260px',
      });
    }

    const clickHandler = (e: maplibregl.MapMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ['order-markers-layer'] });
      if (!features.length) return;
      const props = features[0].properties;
      if (!props) return;
      const idx = parseInt(props['seq'], 10) - 1;
      const marker = geocodedMarkers[idx]?.marker;
      if (!marker) return;
      popupRef.current
        ?.setLngLat(e.lngLat)
        .setHTML(buildOrderPopupHTML(marker, idx + 1))
        .addTo(map);
    };

    map.on('click', 'order-markers-layer', clickHandler);
    map.on('mouseenter', 'order-markers-layer', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'order-markers-layer', () => { map.getCanvas().style.cursor = ''; });

    return () => {
      if (map.getLayer('order-labels-layer')) map.removeLayer('order-labels-layer');
      if (map.getLayer('order-markers-layer')) map.removeLayer('order-markers-layer');
      if (map.getSource('order-markers')) map.removeSource('order-markers');
      popupRef.current?.remove();
      map.off('click', 'order-markers-layer', clickHandler);
    };
  }, [geocodedMarkers, map, isLoaded, imagesReady]);

  return null;
}

function createImageData(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const size = ORDER_ICON_SIZE * 2;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, size, size);
      resolve(canvas);
    };
    img.src = dataUrl;
  });
}

function geojsonFromMarkers(geocodedMarkers: Array<{ marker: TripOrderMarker; coords: [number, number]; geocoded: boolean }>) {
  return {
    type: 'FeatureCollection' as const,
    features: geocodedMarkers.map((g, idx) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: g.coords,
      },
      properties: {
        seq: String(idx + 1),
        status: g.marker.deliveryStatus ?? 'PENDING',
        geocoded: g.geocoded,
      },
    })),
  };
}

function buildOrderPopupHTML(order: TripOrderMarker, _index: number): string {
  const statusColor = order.deliveryStatus === 'DELIVERED' ? '#16a34a'
    : order.deliveryStatus === 'FAILED' ? '#dc2626'
    : order.deliveryStatus === 'IN_TRANSIT' ? '#f59e0b'
    : '#6b7280';
  return `
    <div style="font-family: system-ui, sans-serif; padding: 4px; min-width: 200px;">
      <div style="font-weight: 700; font-size: 13px; margin-bottom: 4px; color: #111;">
        ${order.orderNumber}
      </div>
      <div style="font-size: 12px; color: #374151; margin-bottom: 2px;">
        <strong>${order.customerName}</strong>
      </div>
      <div style="font-size: 11px; color: #6b7280; margin-bottom: 6px;">
        ${order.formattedAddress}
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px;">
        <span style="color: ${statusColor}; font-weight: 600;">
          ${order.deliveryStatus ?? order.orderStatus}
        </span>
        <span style="font-weight: 700; color: #111;">
          ${typeof order.totalAmount === 'number' ? order.totalAmount.toLocaleString('en-LK', { style: 'currency', currency: 'LKR' }) : order.totalAmount}
        </span>
      </div>
    </div>
  `;
}

export default function Tracking() {
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('chase3d');
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ latitude: number; longitude: number } | null>(null);
  const { geocodedMarkers, loading: ordersLoading, totalCount, geocodedCount } = useTripOrderMarkers(selectedDriverId);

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
        {totalCount > 0 && (
          <span className="text-sm text-blue-600 font-medium">
            {geocodedCount}/{totalCount} order{totalCount !== 1 ? 's' : ''} pinned
          </span>
        )}
        {ordersLoading && selectedDriverId && (
          <span className="text-sm text-muted-foreground">Loading orders…</span>
        )}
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
            <MapController
              currentView={viewMode === 'chase3d' ? 'chase' : 'top'}
              onViewChange={(view) => setViewMode(view === 'chase' ? 'chase3d' : 'top')}
              driverLat={selectedDriver?.lat ?? null}
              driverLng={selectedDriver?.lng ?? null}
              driverHeading={selectedDriver?.heading ?? null}
            />
            <DriverMarkers
              drivers={driversWithPosition}
              viewMode={viewMode}
              onDriverClick={handleDriverClick}
            />
            <OrderMarkers geocodedMarkers={geocodedMarkers} />
          </MapContainer>

          <div className="absolute bottom-3 left-3 right-3 z-10 bg-white/40 backdrop-blur-md border border-white/20 rounded-lg px-3 py-2 shadow-sm">
            <div className="grid grid-cols-4 gap-4">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-600 mb-0.5">Speed</p>
                <p className="text-base font-bold tabular-nums text-gray-900">
                  {selectedDriver && selectedDriver.speed !== null
                    ? (selectedDriver.speed * 3.6).toFixed(0)
                    : '0'}
                  <span className="text-[10px] font-medium text-gray-500 ml-0.5">km/h</span>
                </p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-600 mb-0.5">Heading</p>
                <p className="text-base font-bold tabular-nums text-gray-900">
                  {selectedDriver ? selectedDriver.heading.toFixed(0) : '—'}
                  <span className="text-[10px] font-medium text-gray-500 ml-0.5">°</span>
                </p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-600 mb-0.5">Position</p>
                <p className="text-base font-bold tabular-nums text-gray-900">
                  {selectedDriver
                    ? `${selectedDriver.lat.toFixed(4)}, ${selectedDriver.lng.toFixed(4)}`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-600 mb-0.5">Orders</p>
                <p className="text-base font-bold tabular-nums text-gray-900">
                  {totalCount > 0
                    ? `${geocodedCount}/${totalCount}`
                    : ordersLoading ? '…' : '0'}
                  <span className="text-[10px] font-medium text-gray-500 ml-0.5">pins</span>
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
