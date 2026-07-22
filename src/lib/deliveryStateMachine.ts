// User-facing delivery state machine — superset of what
// com.ebee.delivery.service.DeliveryStateMachine (backend) accepts via
// updateDeliveryStatus. The extra transition — PENDING -> ASSIGNED —
// is the AssignDriver flow, which uses a separate endpoint
// (assignDelivery) and is triggered by dragging a PENDING card onto
// the ASSIGNED column. handleDragEnd in Delivery.tsx routes that drop
// to the AssignDriver dialog instead of calling updateDeliveryStatus.
//
// Used by the Kanban board to disable invalid drop targets and by the
// error toast to show the user what the next valid step is.

import type { DeliveryStatus } from '../services/deliveryService'

const VALID_TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  PENDING: ['ASSIGNED'],
  ASSIGNED: ['PICKED_UP', 'FAILED'],
  PICKED_UP: ['IN_TRANSIT', 'FAILED'],
  IN_TRANSIT: ['DELIVERED', 'FAILED'],
  FAILED: ['PENDING', 'FAILED_PERMANENT'],
  DELIVERED: [],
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
