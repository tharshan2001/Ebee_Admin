import { useEffect } from 'react';
import maplibregl from 'maplibre-gl';
import { useMap } from '@/components/ui/map';
import { escapeHtml } from '@/lib/escapeHtml';
import type { Stop } from '@/hooks/tracking/useTripOrderMarkers';

function popupHtml({ order, pin }: Stop): string {
  return `
    <div style="font-size: 12px; min-width: 180px; color: #374151;">
      <div style="font-weight: 700; color: #111;">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.customerName)}</div>
      <div>${escapeHtml(order.formattedAddress)}</div>
      <div>${escapeHtml(order.customerPhone)}</div>
      ${pin?.exact ? '' : '<div style="margin-top: 4px; font-weight: 600;">Pin is town only</div>'}
    </div>`;
}

/** Numbered like the list in the card. The numbers are labels, not a delivery order. */
export function StopPins({ stops }: { stops: Stop[] }) {
  const { map, isLoaded } = useMap();

  useEffect(() => {
    if (!map || !isLoaded) return;
    const markers = stops.flatMap((stop, i) => {
      if (!stop.pin) return [];
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = String(i + 1);
      element.setAttribute('aria-label', `Stop ${i + 1}: ${stop.order.customerName}`);
      element.className = `flex size-7 cursor-pointer items-center justify-center rounded-full border-2 bg-card text-xs font-semibold text-foreground ${
        stop.pin.exact ? 'border-brand-green-deep' : 'border-dashed border-brand-warn'
      }`;
      return [new maplibregl.Marker({ element })
        .setLngLat(stop.pin.coords)
        .setPopup(new maplibregl.Popup({ offset: 16, maxWidth: '260px' }).setHTML(popupHtml(stop)))
        .addTo(map)];
    });
    return () => markers.forEach(marker => marker.remove());
  }, [map, isLoaded, stops]);

  return null;
}
