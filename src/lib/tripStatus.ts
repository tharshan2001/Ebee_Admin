import type { TripStatus } from '@/services/tripService'

export const TRIP_STATUS: Record<TripStatus, { label: string; variant: 'success' | 'warning' | 'error' | 'info' }> = {
  PLANNED: { label: 'Planning', variant: 'info' },
  IN_PROGRESS: { label: 'In progress', variant: 'warning' },
  ADMIN_COMPLETED: { label: 'Confirmed', variant: 'info' },
  DONE: { label: 'Done', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'error' },
}
