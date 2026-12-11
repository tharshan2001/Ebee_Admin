import type { DeliveryStatus } from '../services/deliveryService'

type Variant = 'success' | 'warning' | 'error' | 'info' | 'neutral'

export const STATUS_CONFIG: Record<DeliveryStatus, { label: string; variant: Variant; dot: string; color: string }> = {
  PENDING: { label: 'Waiting', variant: 'warning', dot: 'bg-gray-400', color: 'bg-gray-100' },
  ASSIGNED: { label: 'Assigned', variant: 'info', dot: 'bg-blue-500', color: 'bg-blue-50' },
  PICKED_UP: { label: 'Picked up', variant: 'info', dot: 'bg-purple-500', color: 'bg-purple-50' },
  IN_TRANSIT: { label: 'In transit', variant: 'warning', dot: 'bg-amber-500', color: 'bg-amber-50' },
  DELIVERED: { label: 'Delivered', variant: 'success', dot: 'bg-emerald-500', color: 'bg-emerald-50' },
  FAILED: { label: 'Failed', variant: 'error', dot: 'bg-destructive', color: 'bg-red-50' },
  FAILED_PERMANENT: { label: 'Failed for good', variant: 'error', dot: 'bg-red-700', color: 'bg-red-50' },
}

/** Board columns, left to right. Failed-for-good deliveries sit in "Failed". */
export const BOARD_COLUMNS: DeliveryStatus[] = ['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'FAILED', 'DELIVERED']

export const columnOf = (status: DeliveryStatus): DeliveryStatus => status === 'FAILED_PERMANENT' ? 'FAILED' : status

/** How far back the board shows delivered and permanently failed deliveries. */
export const CLOSED_DAYS = 7

const day = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
const dayTime = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const formatDay = (value: string) => day.format(new Date(value))
export const formatDayTime = (value: string) => dayTime.format(new Date(value))

export const money = (value: number | null) =>
  `LKR ${(value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
