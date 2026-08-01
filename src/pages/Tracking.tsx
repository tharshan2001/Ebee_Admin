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

interface OrderMarkerData {
  marker: maplibregl.Marker;
  popup: maplibregl.Popup;
  order: TripOrderMarker;
  coords: [number, number];
  element: HTMLDivElement;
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
  const markersRef = useRef<Map<string, OrderMarkerData>>(new Map());

  const packageImages = useMemo(() => {
    const markerSize = 40;
    return {
      pending: renderPackageBoxToDataUrl(markerSize, false, false),
      delivered: renderPackageBoxToDataUrl(markerSize, true, false),
      failed: renderPackageBoxToDataUrl(markerSize, false, true),
    };
  }, []);

  const getPackageImage = (order: TripOrderMarker): string => {
    if (order.deliveryStatus === 'DELIVERED') return packageImages.delivered;
    if (order.deliveryStatus === 'FAILED') return packageImages.failed;
    return packageImages.pending;
  };

  useEffect(() => {
    if (!map || !isLoaded) return;

    const currentIds = new Set(geocodedMarkers.map(g => g.marker.orderId));

    // Remove stale markers
    markersRef.current.forEach((data, orderId) => {
      if (!currentIds.has(orderId)) {
        data.marker.remove();
        data.popup.remove();
        markersRef.current.delete(orderId);
      }
    });

    geocodedMarkers.forEach((g, index) => {
      const coords = g.coords;
      const existing = markersRef.current.get(g.marker.orderId);
      const pkgImg = getPackageImage(g.marker);

      if (existing) {
        existing.marker.setLngLat(coords);
        existing.coords = coords;
        const img = existing.element.querySelector('img');
        if (img) {
          img.src = pkgImg;
        }
        existing.popup.setHTML(buildOrderPopupHTML(g.marker, index + 1));
      } else {
        const el = document.createElement('div');
        el.style.cssText = `
          cursor: pointer;
          transition: transform 0.15s;
          filter: drop-shadow(0 3px 6px rgba(0,0,0,0.35));
        `;
        const img = document.createElement('img');
        img.src = pkgImg;
        img.alt = 'package';
        img.style.cssText = `
          width: 80px;
          height: 80px;
          image-rendering: crisp-edges;
          display: block;
        `;
        el.appendChild(img);

        const numBadge = document.createElement('div');
        numBadge.style.cssText = `
          position: absolute;
          bottom: 8px;
          right: 4px;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: ${g.geocoded ? '#2563eb' : '#9ca3af'};
          color: white;
          font-size: 10px;
          font-weight: 700;
          font-family: system-ui, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid white;
          box-shadow: 0 1px 3px rgba(0,0,0,0.3);
        `;
        numBadge.textContent = String(index + 1);
        el.style.position = 'relative';
        el.appendChild(numBadge);

        el.title = g.geocoded ? g.marker.formattedAddress : `${g.marker.formattedAddress} (approximate location)`;

        const enterListener = () => { el.style.transform = 'scale(1.15)'; };
        const leaveListener = () => { el.style.transform = 'scale(1)'; };
        el.addEventListener('mouseenter', enterListener);
        el.addEventListener('mouseleave', leaveListener);

        const popup = new maplibregl.Popup({
          offset: 16,
          closeButton: true,
          closeOnClick: false,
          maxWidth: '260px',
        }).setHTML(buildOrderPopupHTML(g.marker, index + 1));

        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat(coords)
          .addTo(map);

        el.addEventListener('click', () => {
          el.style.zIndex = '10';
        });

        markersRef.current.set(g.marker.orderId, {
          marker,
          popup,
          order: g.marker,
          coords,
          element: el,
        });
      }
    });
  }, [geocodedMarkers, map, isLoaded, packageImages]);

  useEffect(() => {
    return () => {
      markersRef.current.forEach(data => {
        data.marker.remove();
        data.popup.remove();
      });
      markersRef.current.clear();
    };
  }, [map]);

  return null;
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
