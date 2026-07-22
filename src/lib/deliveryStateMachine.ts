// Mirror of the backend's DeliveryStateMachine.VALID_TRANSITIONS.
// Used by the Kanban board to disable invalid drop targets and by the
// error toast to show the user what the next valid step is.

import type { DeliveryStatus } from '../services/deliveryService'

const VALID_TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  PENDING: [],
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

export function isTerminal(status: DeliveryStatus): boolean {
  return VALID_TRANSITIONS[status]?.length === 0
}
