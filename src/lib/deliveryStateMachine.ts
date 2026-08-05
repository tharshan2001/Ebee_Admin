// User-facing delivery state machine — matches what
// com.ebee.delivery.service.DeliveryStateMachine (backend) accepts via
// updateDeliveryStatus.
//
// NOTE: Frontend validation is disabled — the backend enforces the state
// machine and returns error messages. This file is kept for reference only.
//
// State machine (enforced for everyone):
//   PENDING → FAILED
//   PICKED_UP → IN_TRANSIT, FAILED
//   IN_TRANSIT → DELIVERED, FAILED
//   FAILED → PENDING, FAILED_PERMANENT (admin only)
//   DELIVERED → (terminal)
//   FAILED_PERMANENT → (terminal)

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
