import type { DriverResponse } from '@/services/driverService'

/** How each availability shows as a badge. ON_TRIP is set by the system, not by hand. */
export const AVAILABILITY_CONFIG: Record<string, { label: string; variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'; dot: string }> = {
  AVAILABLE: { label: 'Available', variant: 'success', dot: 'bg-emerald-500' },
  ON_TRIP: { label: 'On trip', variant: 'info', dot: 'bg-blue-500' },
  OFFLINE: { label: 'Offline', variant: 'neutral', dot: 'bg-gray-400' },
  SUSPENDED: { label: 'Suspended', variant: 'error', dot: 'bg-destructive' },
}

/** What an admin can set a driver to by hand. */
export const MANUAL_AVAILABILITY: DriverResponse['availability'][] = ['AVAILABLE', 'OFFLINE', 'SUSPENDED']
