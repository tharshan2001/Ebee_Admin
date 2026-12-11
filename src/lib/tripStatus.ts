import type { TripStatus } from '@/services/tripService'

export const TRIP_STATUS: Record<TripStatus, { label: string; variant: 'success' | 'warning' | 'error' | 'info' }> = {
  PLANNED: { label: 'Planning', variant: 'info' },
  IN_PROGRESS: { label: 'In progress', variant: 'warning' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'error' },
}
