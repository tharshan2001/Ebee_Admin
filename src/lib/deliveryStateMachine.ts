// User-facing delivery state machine — matches what
// com.ebee.delivery.service.DeliveryStateMachine (backend) accepts via
// updateDeliveryStatus.
//
// NOTE: Frontend validation is disabled — the backend enforces the state
// machine and returns error messages. This file is kept for reference only.
//
// Current flow:
//   Transition          Driver  Admin  How
//   PENDING → ASSIGNED   No     Yes    Trip start (TripService.startTrip)
//   PENDING → PICKED_UP  Yes    Yes    Driver app or admin
//   PENDING → FAILED     No     Yes    DeliveryService.updateDeliveryStatus
//   ASSIGNED → PICKED_UP Yes    Yes    Driver app or admin
//   ASSIGNED → FAILED    Yes    Yes    Driver app or admin
//   PICKED_UP → IN_TRANSIT Yes  Yes    Driver app or admin
//   PICKED_UP → FAILED   Yes    Yes    Driver app or admin
//   IN_TRANSIT → DELIVERED Yes  Yes    Driver app or admin
//   IN_TRANSIT → FAILED  Yes    Yes    Driver app or admin
//   FAILED → PENDING     Yes    Yes    Driver app (retry) or admin
//   FAILED → FAILED_PERMANENT No Yes   Admin only
//   DELIVERED → anything  No    No     Terminal state
//   FAILED_PERMANENT → anything No No  Terminal state

import type { DeliveryStatus } from '../services/deliveryService'

const VALID_TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  PENDING: ['ASSIGNED', 'PICKED_UP', 'FAILED'],
  ASSIGNED: ['PICKED_UP', 'FAILED'],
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
