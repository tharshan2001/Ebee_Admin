import type { Stop } from '@/hooks/tracking/useTripOrderMarkers';

const FAILED = ['FAILED', 'FAILED_PERMANENT'];

export function splitStops(stops: Stop[]) {
  const delivered = stops.filter(s => s.order.deliveryStatus === 'DELIVERED').length;
  const left = stops.filter(s => s.order.deliveryStatus !== 'DELIVERED' && !FAILED.includes(s.order.deliveryStatus ?? ''));
  return { left, delivered, failed: stops.length - delivered - left.length };
}

export function seenAgo(seenAt: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - seenAt) / 1000));
  return seconds < 60 ? `${seconds} s ago` : `${Math.floor(seconds / 60)} min ago`;
}

export function initials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}
