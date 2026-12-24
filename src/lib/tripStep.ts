import { formatDate, isoDay } from '@/lib/date';
import type { TripResponse } from '@/services/tripService';

export type TripAction = 'confirm' | 'meter' | 'driver' | 'orders' | 'start' | 'map';
export type TripGroup = 'needs' | 'road' | 'planned';

export interface TripStep {
  group: TripGroup;
  action: TripAction;
  /** Why the office has to act. Only for trips that need it. */
  why?: string;
}

export const TRIP_ACTION_LABEL: Record<TripAction, string> = {
  confirm: 'Confirm trip',
  meter: 'Enter end meter',
  driver: 'Pick a driver',
  orders: 'Assign orders',
  start: 'Start trip',
  map: 'See on map',
};

/** "Dec 25, 2026", or both days when it runs longer than one. */
export const tripDates = (trip: TripResponse) =>
  `${formatDate(trip.startDate)}${trip.endDate !== trip.startDate ? ` – ${formatDate(trip.endDate)}` : ''}`

/** The one next step for a trip. Null once it is done or cancelled. */
export function tripStep(trip: TripResponse, today = isoDay()): TripStep | null {
  switch (trip.status) {
    case 'IN_PROGRESS':
      if (trip.orderCount === 0 || trip.openOrderCount > 0) return { group: 'road', action: 'map' };
      return {
        group: 'needs', action: 'confirm',
        why: trip.failedOrderCount > 0 ? `Every stop finished, ${trip.failedOrderCount} failed` : 'Every stop finished',
      };
    case 'ADMIN_COMPLETED':
      return { group: 'needs', action: 'meter', why: 'Confirmed, end meter missing' };
    case 'PLANNED': {
      if (!trip.driverId) return { group: 'needs', action: 'driver', why: 'No driver yet' };
      const action = trip.orderCount === 0 ? 'orders' : 'start';
      return trip.startDate < today ? { group: 'needs', action, why: 'Its start date has passed' } : { group: 'planned', action };
    }
    default:
      return null;
  }
}
