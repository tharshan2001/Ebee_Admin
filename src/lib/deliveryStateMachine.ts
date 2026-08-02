// User-facing delivery state machine — matches what
// com.ebee.delivery.service.DeliveryStateMachine (backend) accepts via
// updateDeliveryStatus. ASSIGNED was removed: drivers are now assigned
// via trips, so a PENDING order keeps its PENDING status until a driver
// picks it up (PICKED_UP).
//
// Used by the Kanban board to disable invalid drop targets and by the
// error toast to show the user what the next valid step is.

import type { DeliveryStatus } from '../services/deliveryService'

const VALID_TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  PENDING: ['FAILED'],
  PICKED_UP: ['IN_TRANSIT', 'FAILED'],
  IN_TRANSIT: ['DELIVERED', 'FAILED'],
  DELIVERED: [],
  FAILED: ['PENDING', 'FAILED_PERMANENT'],
  FAILED_PERMANENT: [],
}

export function isValidTransition(
  from: DeliveryStatus,
  to: DeliveryStatus
): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to)
}

export function allowedNextStatuses(
  from: DeliveryStatus
): readonly DeliveryStatus[] {
  return VALID_TRANSITIONS[from] ?? []
}
